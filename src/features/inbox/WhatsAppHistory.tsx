import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, SmilePlus, UsersRound } from 'lucide-react';
import { requireSupabase } from '../../core/supabase/client';
import type { Database } from '../../core/supabase/database.types';
import { formatRuntimeDateTime } from '../settings/runtime-preferences';
import { available, readOrigins } from './OriginPicker';
import styles from './inbox.module.css';

type Tables = Database['public']['Tables'];
type Group = Tables['harpia_wa_groups']['Row'];
type Reaction = Pick<Tables['harpia_wa_reactions']['Row'], 'external_id' | 'mine' | 'emoji'>;
type Destination = { groupId?:string; conversationId?:string };
const quick = ['👍','❤️','😂','😮','😢','🙏','👏','🔥'];
const kinds:Record<string,string> = {audio:'Áudio',image:'Imagem',document:'Documento',video:'Vídeo',sticker:'Figurinha'};

// Só consultar a conversa aberta. Não iniciar o canal nem enviar ações durante a leitura.
function useLive<T>(key:string|undefined, load:()=>Promise<T>, seconds=20) {
  const [state,setState]=useState<{key:string;data?:T;error?:string}>();
  const [version,setVersion]=useState(0);
  const loader=useRef(load);
  loader.current=load;
  useEffect(()=>{
    if (!key) return;
    let live=true;
    let timer=0;
    async function tick() {
      if (!live || !key) return;
      if (!document.hidden) {
        try {
          const data=await loader.current();
          if(live) setState({key,data});
        } catch {
          if(live) setState({key,error:'Não foi possível atualizar.'});
        }
      }
      if(live) timer=window.setTimeout(tick,seconds*1000);
    }
    void tick();
    return ()=>{live=false;window.clearTimeout(timer)};
  },[key,version,seconds]);
  return { data:key===state?.key?state?.data:undefined, error:key===state?.key?state?.error:undefined, reload:()=>setVersion(v=>v+1) };
}

export function useReactions(column:'group_id'|'conversation_id',id?:string) {
  const result=useLive(id&&column+id,async()=>{
    const rows:Reaction[]=[];
    for(let offset=0;;offset+=500) {
      const {data,error}=await requireSupabase().from('harpia_wa_reactions').select('external_id,mine,emoji')
        .eq(column,id!).neq('emoji','').order('id').range(offset,offset+499);
      if(error) throw error;
      rows.push(...data);
      if(data.length<500) break;
    }
    return rows;
  });
  const entries=useMemo(()=>{
    const index=new Map<string,Reaction[]>();
    for(const row of result.data||[]) {
      const items=index.get(row.external_id)||[];
      items.push(row);
      index.set(row.external_id,items);
    }
    return index;
  },[result.data]);
  return {entries,reload:result.reload,error:result.error?'Reações indisponíveis.':''};
}

async function interact(body:Destination & ({action:'reaction';messageId:string;emoji:string}|{action:'group-text';text:string})) {
  const {data,error}=await requireSupabase().functions.invoke('whatsapp-transport',{body});
  if(error || data?.ok!==true) throw Error();
  return data.recorded?'':'Ação aceita pelo canal. Histórico pendente de sincronização.';
}

export function ReactionBar({groupId,conversationId,messageId,items=[],online,manage,refresh}: Destination & {
  messageId:string; items?:Reaction[]; online:boolean; manage:boolean; refresh:()=>void
}) {
  const [open,show]=useState(false);
  const [busy,wait]=useState(false);
  const [note,report]=useState('');
  const locked=useRef(false);
  const own=items.find(x=>x.mine)?.emoji;
  const counts=new Map<string,number>();
  for(const item of items) counts.set(item.emoji,(counts.get(item.emoji)||0)+1);
  if(!manage&&!items.length) return null;
  async function react(emoji:string) {
    if(!manage||!online||locked.current) return;
    locked.current=true;
    show(false);wait(true);report('');
    try {
      report(await interact({action:'reaction',groupId,conversationId,messageId,emoji}));
    } catch { report('Reação sem confirmação. Confira o histórico antes de repetir.'); }
    finally { locked.current=false;wait(false);refresh(); }
  }
  return <div className={styles.reactions} onKeyDown={e=>{if(e.key==='Escape')show(false)}}>
    {[...counts].map(([emoji,count])=><span key={emoji} title={emoji===own?'Sua reação':groupId?'Reação do grupo':'Reação do cliente'}>
      {emoji}{count>1?' '+count:''}
    </span>)}
    {manage&&<button type="button" aria-label="Reagir" title={online?'Reagir':'WhatsApp desconectado'} aria-expanded={open}
      disabled={!online||busy} onClick={()=>show(v=>!v)}><SmilePlus size={15}/></button>}
    {open&&manage&&online&&<div className={styles.reactionOptions} role="group" aria-label="Escolher reação">
      {quick.map(emoji=><button type="button" key={emoji} aria-label={'Reagir com '+emoji} aria-pressed={own===emoji}
        disabled={own===emoji} onClick={()=>void react(emoji)}>{emoji}</button>)}
      {own&&<button type="button" onClick={()=>void react('')}>Remover reação</button>}
    </div>}
    {note&&<small role="status">{note}</small>}
  </div>;
}

async function listGroups() {
  const groups:Group[]=[];
  for(let offset=0;;offset+=250) {
    const {data,error}=await requireSupabase().from('harpia_wa_groups').select('id,account_id,subject,last_at')
      .order('last_at',{ascending:false,nullsFirst:false}).order('id').range(offset,offset+249);
    if(error) throw error;
    groups.push(...data);
    if(data.length<250) break;
  }
  return groups;
}

function GroupThread({group,online,origin,back,refresh}:{group:Group;online:boolean;origin:string;back:()=>void;refresh:()=>void}) {
  const [limit,more]=useState(50);
  const [text,change]=useState('');
  const [busy,wait]=useState(false);
  const [note,report]=useState('');
  const locked=useRef(false),pane=useRef<HTMLDivElement>(null);
  const prev=useRef<{height:number;top:number}|undefined>(undefined);
  const follow=useRef(true);
  const result=useLive(group.id+'-'+limit,async()=>{
    const rows:Tables['harpia_wa_history']['Row'][]=[];
    for(let offset=0;offset<=limit;offset+=250){
      const end=Math.min(limit,offset+249);
      const {data,error}=await requireSupabase().from('harpia_wa_history')
        .select('id,group_id,external_id,author_name,mine,kind,body,sent_at')
        .eq('group_id',group.id).order('sent_at',{ascending:false}).order('id',{ascending:false}).range(offset,end);
      if(error) throw error;
      rows.push(...data);
      if(data.length<end-offset+1)break;
    }
    return {rows:rows.slice(0,limit).reverse(),older:rows.length>limit};
  },10);
  const reactions=useReactions('group_id',group.id);
  useEffect(()=>{
    const el=pane.current;
    if(!el||!result.data)return;
    if(prev.current) el.scrollTop=el.scrollHeight-prev.current.height+prev.current.top;
    else if(follow.current) el.scrollTop=el.scrollHeight;
    prev.current=undefined;
  },[result.data]);
  function earlier() {
    if(pane.current) prev.current={height:pane.current.scrollHeight,top:pane.current.scrollTop};
    more(n=>n+50);
  }
  async function send(event:React.FormEvent) {
    event.preventDefault();
    if(!online||!text.trim()||locked.current) return;
    locked.current=true;wait(true);report('');
    try {
      report(await interact({action:'group-text',groupId:group.id,text:text.trim()}));
      change('');follow.current=true;refresh();
    } catch { report('Envio sem confirmação. Confira o histórico antes de repetir.'); }
    finally { result.reload(); locked.current=false;wait(false); }
  }
  return <main className={styles.chatPane} aria-label="Histórico do grupo">
    <header className={styles.chatHeader}>
      <div className={styles.chatContact}>
        <button type="button" aria-label="Voltar aos grupos" className={styles.threadIcon} disabled={busy} onClick={back}><ArrowLeft size={18}/></button>
        <div><strong>{group.subject}</strong><p>{origin} · {online?'Conectado':'Desconectado'}</p></div>
      </div>
      <button className={styles.whatsappWebButton} type="button" onClick={()=>{result.reload();reactions.reload();refresh()}}>Atualizar</button>
    </header>
    <div className={styles.messageArea} ref={pane} onScroll={e=>{
      const el=e.currentTarget;
      follow.current=el.scrollHeight-el.scrollTop-el.clientHeight<50;
    }}>
      {result.error&&<p role="alert">Não foi possível carregar o histórico.</p>}
      {reactions.error&&<p role="alert">{reactions.error}</p>}
      {!result.error&&!result.data&&<p role="status">Carregando histórico…</p>}
      {result.data?.older&&<button type="button" className={styles.whatsappWebButton} onClick={earlier}>Carregar mensagens anteriores</button>}
      {result.data?.rows.length===0&&<p role="status">Nenhuma mensagem sincronizada neste grupo.</p>}
      {result.data?.rows.map(row=><article key={row.id} className={row.mine?styles.outboundMessage:styles.inboundMessage}>
        <strong>{row.mine?'Você':row.author_name||'Participante'}</strong>
        {row.kind!=='text'&&<small>{kinds[row.kind]||'Anexo'} · disponível no WhatsApp</small>}
        {row.body&&<p>{row.body}</p>}
        <ReactionBar groupId={group.id} messageId={row.id} items={reactions.entries.get(row.external_id)}
          online={online} manage refresh={reactions.reload}/>
        <footer>{formatRuntimeDateTime(row.sent_at)}</footer>
      </article>)}
    </div>
    <div className={styles.composerArea}>
      {note&&<p role="status">{note}</p>}
      <form className={styles.composer} onSubmit={send}>
        <input value={text} maxLength={4096} aria-label="Mensagem para o grupo" onChange={e=>change(e.target.value)}
          placeholder={online?'Mensagem para o grupo':'WhatsApp desconectado'} disabled={!online||busy}/>
        <button type="submit" disabled={!online||!text.trim()||busy}>{busy?'Enviando…':'Enviar'}</button>
      </form>
    </div>
  </main>;
}

export function WhatsAppGroups({onBack}:{onBack:()=>void}) {
  const [id,select]=useState('');
  const [query,search]=useState('');
  const groups=useLive('groups',listGroups);
  const channels=useLive('channels',readOrigins);
  const selected=groups.data?.find(row=>row.id===id);
  const origin=(row:Group)=>channels.data?.find(item=>item.id===row.account_id);
  const label=(row:Group)=>origin(row)?.display_name||'WhatsApp';
  const account=selected&&origin(selected);
  const results=groups.data?.filter(g=>(g.subject+' '+label(g)).toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR')));
  function reload(){groups.reload();channels.reload()}
  return <section className={[styles.workspace,styles.profileHidden,styles.groupWorkspace].join(' ')} data-open={!!selected} aria-label="Grupos do WhatsApp">
    <aside className={styles.conversationList}>
      <header><div><span className={styles.kicker}>INBOX</span><h1>Grupos</h1></div>
        <button className={styles.whatsappWebButton} type="button" onClick={onBack}>Conversas</button>
      </header>
      <div className={styles.conversationSearch}><input type="search" placeholder="Buscar grupo" aria-label="Buscar grupo" value={query} onChange={e=>search(e.target.value)}/></div>
      <div className={styles.hpBar}><button type="button" onClick={reload}>Atualizar</button></div>
      {(groups.error||channels.error)&&<p role="alert">Não foi possível atualizar a lista de grupos ou canais.</p>}
      {!groups.error&&!results&&<p role="status">Carregando grupos…</p>}
      {results?.length===0&&<div className={styles.conversationEmpty}><p>{query?'Nenhum grupo encontrado.':'Nenhum grupo sincronizado pelo WhatsApp.'}</p></div>}
      <div className={styles.conversations}>{results?.map(group=><button type="button" key={group.id} aria-pressed={group.id===id}
        className={styles.conversationButton+(group.id===id?' '+styles.selectedConversation:'')} onClick={()=>select(group.id)}>
        <span className={styles.conversationAvatar}><UsersRound size={18}/></span>
        <span className={styles.conversationCopy}><strong>{group.subject}</strong>
          <span className={styles.conversationMeta}>{label(group)} {group.last_at&&formatRuntimeDateTime(group.last_at)}</span>
        </span>
      </button>)}</div>
    </aside>
    {selected?<GroupThread key={selected.id} group={selected} online={!!account&&available(account)} origin={label(selected)}
      back={()=>select('')} refresh={reload}/>:<main className={styles.chatPane}><div className={styles.chatEmpty}><h2>Selecione um grupo</h2></div></main>}
  </section>;
}
