import {useEffect,useState,useRef} from 'react';
import {requireSupabase} from '../../core/supabase/client';
import {Button} from '../../shared/crm/button';
import {Input} from '../../shared/crm/input';
import {Dialog,DialogContent,DialogDescription,DialogTitle,DialogHeader} from '../../shared/crm/dialog';
import {available,readOrigins} from './OriginPicker';

async function activeOrigin(chatId:string) {
  const [rows,chat]=await Promise.all([readOrigins(),requireSupabase().from('inbox_conversations')
    .select('channel_account_id,external_thread_id').eq('id',chatId).eq('channel','whatsapp').single()]);
  if(chat.error||!chat.data||chat.data.external_thread_id?.endsWith('@g.us'))return null;
  return rows.find(row=>row.id===chat.data.channel_account_id&&available(row))?.id||null;
}

export function CreateGroup({chatId,name,className,onSuccess}:{chatId:string;name:string;className:string;onSuccess:(s:string)=>void}) {
  const [open,show]=useState(false),[subject,change]=useState(''),[origin,setOrigin]=useState('');
  const [busy,setBusy]=useState(false),[notice,setNotice]=useState('');
  const locked=useRef(false);
  useEffect(()=>{
    if(!open)return;
    let live=true;
    change('');setOrigin('');setNotice('Verificando a conexão…');
    void activeOrigin(chatId).then(id=>{
      if(!live)return;
      setOrigin(id||'');
      setNotice(id?'':'Selecione uma origem conectada para esta conversa individual.');
    }).catch(()=>{if(live)setNotice('Não foi possível verificar a conexão.')});
    return ()=>{live=false};
  },[open,chatId]);
  async function submit(event:React.FormEvent) {
    event.preventDefault();
    if(!origin||locked.current||!subject.trim())return;
    locked.current=true;setBusy(true);
    try {
      if(await activeOrigin(chatId)!==origin)throw Error();
      const {data,error}=await requireSupabase().functions.invoke('whatsapp-transport',{
        body:{action:'group',conversationId:chatId,subject:subject.trim()}
      });
      if(error||!data?.ok||!data.groupId)throw Error();
      show(false);onSuccess(data.recorded===false?'Grupo criado. Histórico pendente de sincronização.':'Grupo criado pelo WhatsApp. Abra Grupos para ver o histórico.');
    }catch{
      setOrigin('');setNotice('Sem confirmação. Verifique o WhatsApp antes de tentar novamente.');
    }finally{locked.current=false;setBusy(false)}
  }
  return <Dialog open={open} onOpenChange={value=>{if(!busy)show(value)}}>
    <button type="button" className={className} onClick={()=>show(true)}>Criar grupo</button>
    <DialogContent className="hp-agenda">
      <DialogHeader><DialogTitle>Criar grupo no WhatsApp</DialogTitle>
        <DialogDescription>Ao confirmar, o WhatsApp criará um grupo com {name}.</DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-3">
        <label>Nome do grupo<Input autoFocus required maxLength={100} disabled={busy} value={subject} onChange={e=>change(e.target.value)}/></label>
        {notice&&<p role="status">{notice}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={busy} onClick={()=>show(false)}>Cancelar</Button>
          <Button type="submit" disabled={busy||!origin||!subject.trim()}>{busy?'Criando…':'Criar grupo'}</Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>
}
