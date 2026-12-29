import {useState,useEffect,useRef} from 'react';
import {Send,RefreshCw,Loader2} from 'lucide-react';
import {Button} from '../../shared/crm/button';
import {Input} from '../../shared/crm/input';
import {BroadcastRotationFields} from './BroadcastRotationFields';
import {parseBroadcastRotation} from './broadcastRotation';
import {available,readOrigins,type Origin} from '../inbox/OriginPicker';
import {type Campaign,type Registration,history,register,change,startCampaign,pauseCampaign,running,type RunnerStatus} from './campaignRepository';

type Audience={id:string;name:string;revision:number};
type Props={audiences:Audience[];recipients:(id:string)=>string[];reload:number};
const explain=(e:unknown)=>e instanceof Error?e.message:'Não foi possível confirmar a operação. Confira o histórico.';
export function MassBroadcastPanel({audiences,recipients,reload}:Props){
 const [selectedAudienceId,setSelectedAudienceId]=useState<string|null>(null);
 const [sessionId,setSessionId]=useState('');
 const [message,setMessage]=useState(''),[intervals,setIntervals]=useState('1,5');
 const [limit,setLimit]=useState(200);
 const [sending,setSending]=useState(false),[error,setError]=useState(''),[info,setInfo]=useState('');
 const [loading,setLoading]=useState(true),[token,bump]=useState(0);
 const [sessions,setSessions]=useState<Origin[]>([]),[recent,setRecent]=useState<Campaign[]>([]);
 const pending=useRef(false),mounted=useRef(true);
 const [active,setActive]=useState<RunnerStatus|null>(null);
 const [unavailable,setUnavailable]=useState(false);
 const lastRequest=useRef({signature:'',id:''});
 const selected=audiences.find(a=>a.id===selectedAudienceId);
 const valid=Number.isInteger(limit)&&limit>=1&&limit<=500;
 const ids=selected&&valid?recipients(selected.id).slice(0,limit):[];
 useEffect(()=>{
  mounted.current=true;
  return ()=>{mounted.current=false};
 },[]);
 useEffect(()=>{
  let live=true;
  setLoading(true);setSessions([]);
  void Promise.all([history(),audiences.length?readOrigins():Promise.resolve([]),running()]).then(([rows,channels,job])=>{
   if(!live)return;
   setActive(job);setUnavailable(false);setRecent(rows);setSessions(channels.filter(available));
  }).catch(()=>{if(live){setUnavailable(true);setError("Falha ao atualizar os canais ou o histórico. Tente novamente.")}})
    .finally(()=>{if(live)setLoading(false)});
  return ()=>{live=false};
 },[token,reload,audiences.length]);
 useEffect(()=>{
  if(!active?.id)return;
  let live=true,checking=false;
  const timer=window.setInterval(async()=>{
   if(!live||checking||pending.current)return;
   checking=true;
   try{
    const [job,rows]=await Promise.all([running(),history()]);
    if(!live||pending.current)return;
    setUnavailable(false);setRecent(rows);setActive(job);
    if(!job)setInfo("A rodada parou. Confira os resultados no histórico antes de retomar.");
   }catch{if(live)setUnavailable(true)}finally{checking=false}
  },3000);
  return ()=>{live=false;window.clearInterval(timer)};
 },[active?.id]);
 const update=(job:Campaign)=>{if(mounted.current)setRecent(old=>[job,...old.filter(j=>j.id!==job.id)].slice(0,30))};
 async function operate(fn:()=>Promise<void>){
  if(pending.current)return;
  pending.current=true;setSending(true);setError('');setInfo('');
  try{await fn()}
  catch(e){if(mounted.current)setError(explain(e))}
  finally{pending.current=false;if(mounted.current){setSending(false);bump(n=>n+1)}}
 }
 async function run(job:Campaign){
  await startCampaign(job);
  if(mounted.current){setActive({id:job.id,stopping:false});setInfo("Rodada iniciada no servidor. Acompanhe o resultado no histórico.")}
 }
 async function handleSend(){
  if(!selected||!ids.length||!valid||!sessions.some(c=>c.id===sessionId&&available(c)))return;
  await operate(async()=>{
   const rotation=parseBroadcastRotation(message,intervals);
   const body:Omit<Registration,'id'>={audience_id:selected!.id,audience_revision:selected!.revision,channel_id:sessionId,
    recipient_ids:ids,phrases:rotation.messages,intervals_ms:rotation.intervalsMs};
   const signature=JSON.stringify(body);
   if(!window.confirm('Enviar pelo WhatsApp para '+ids.length+' contatos de “'+selected!.name+'”? Confirme que todos autorizaram as mensagens. O processamento continua no servidor se você fechar esta página. Você pode pausá-lo no histórico.'))return;
   if(lastRequest.current.signature!==signature)lastRequest.current={signature,id:crypto.randomUUID()};
   const job=await register({...body,id:lastRequest.current.id});
   update(job);
   if(!mounted.current)return;
   setMessage('');lastRequest.current={signature:'',id:''};
   await run(job);
  });
 }
 function action(row:Campaign,mode:'cancel'|'resume'|'review'){
  const label=mode==='resume'?'Retomar em segundo plano para os contatos restantes autorizados?':
   mode==='review'?'Após conferir o Inbox, marcar este contato para revisão e avançar sem reenviar?':'Cancelar os envios restantes?';
  if(!window.confirm(label))return;
  void operate(async()=>{
   if(mode==='resume')return run(row);
   update(await change(row,mode==='cancel'?{cancelled:true}:{in_flight:false,outcomes:[...row.outcomes,'review']}));
  });
 }
 return <>
     <section aria-label="Preparar disparo em massa" className="space-y-4">
            <div>
              <section className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-center gap-2">
                  <Send className="h-4 w-4 text-muted-foreground" />
                  <h2 className="text-sm font-semibold">Disparo em massa</h2>
                </div>

                <div className="mt-4 grid gap-4">
                  <label className="grid gap-1 text-xs font-medium">Público do disparo
                    <select className="h-9 rounded-md border border-border bg-background px-2" value={selectedAudienceId ?? ""} disabled={sending || !audiences.length} onChange={event=>setSelectedAudienceId(event.target.value || null)}>
                      <option value="">{audiences.length ? "Selecione um público" : "Crie um público para selecioná-lo aqui"}</option>
                      {audiences.map(audience=><option key={audience.id} value={audience.id}>{audience.name}</option>)}
                    </select>
                  </label>

                  <div className="grid gap-2">
                    <label htmlFor="hp-broadcast-origin" className="text-xs">WhatsApp conectado</label>
                    <p className="text-[11px] text-muted-foreground">Cada atendimento usa seu WhatsApp de origem. A seleção abaixo vale para contatos ainda sem origem.</p>
                    <select id="hp-broadcast-origin" className="h-9 rounded-md border border-border bg-background px-2 text-xs" disabled={sending||!sessions.length} value={sessionId} onChange={e=>setSessionId(e.target.value)}>
 <option value="">{sessions.length?"Selecione uma sessão":"Nenhum WhatsApp conectado"}</option>
 {sessions.map((s,i)=><option key={s.id} value={s.id}>{s.display_name||s.phone_number||'Canal '+(i+1)}</option>)}
 </select>
                    {!sessions.length ? (
                      <p className="text-[11px] text-muted-foreground">
                        Conecte o WhatsApp Web em Integrações antes de disparar.
                      </p>
                    ) : null}
                  </div>

                  <BroadcastRotationFields phrases={message} intervals={intervals} setPhrases={setMessage} setIntervals={setIntervals} disabled={sending} />

                  <div className="grid gap-2">
                    <label htmlFor="hp-broadcast-limit" className="text-xs">Limite de envios</label>
                    <Input disabled={sending} id="hp-broadcast-limit" type="number" min={1} max={500} value={limit} onChange={(event) => setLimit(Number(event.target.value || 1))} />
                  </div>

                  {selected&&<p className="text-xs" role="status">{valid?ids.length+" contatos com número válido e único.":"Informe um limite de 1 a 500."}</p>}
                  <Button onClick={()=>void handleSend()} disabled={sending||loading||unavailable||!!active||!ids.length||!message.trim()||!sessions.some(s=>s.id===sessionId&&available(s))}>
                    {sending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                    Enviar disparo
                  </Button>
                </div>
              </section>
            </div>
    </section>
 {info&&<p role="status" className="text-sm">{info}</p>}
 {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
 <section className="rounded-xl border border-border bg-card p-4 space-y-3" aria-label="Histórico de disparos">
  <div className="flex items-center justify-between">
   <h2 className="text-sm font-semibold">Histórico de disparos</h2>
   <Button size="sm" variant="outline" disabled={sending||loading} onClick={()=>{setError('');bump(n=>n+1)}}><RefreshCw className="h-4 w-4"/>Atualizar histórico</Button>
  </div>
  {unavailable&&<p role="alert">O estado da fila não pôde ser confirmado. Atualize antes de prosseguir.</p>}
  {active&&<Button variant="outline" size="sm" disabled={sending||active.stopping} onClick={()=>void operate(async()=>{await pauseCampaign(active.id);if(mounted.current)setInfo("Pausa solicitada. O contato atual pode terminar de ser processado.")})}>{active.stopping?"Pausando…":"Pausar após o contato atual"}</Button>}
  {loading?<p className="text-xs">Atualizando…</p>:recent.length===0&&!error?<p className="text-xs">Nenhum disparo registrado nesta conta.</p>:null}
  {recent.map(row=>{
    const finished=row.cancelled||row.outcomes.length===row.recipient_ids.length;
    const eligible=audiences.some(a=>a.id===row.audience_id&&a.revision===row.audience_revision)
      &&sessions.some(s=>s.id===row.channel_id&&available(s));
    const count=(v:string)=>row.outcomes.filter(r=>r===v).length;
    return <article className="border-t pt-3 text-xs space-y-2" key={row.id}>
      <strong>{audiences.find(a=>a.id===row.audience_id)?.name||'Público arquivado'} · {new Date(row.created_at).toLocaleString('pt-BR')}</strong>
      <p>{row.cancelled?'Cancelado':finished?'Encerrado':active?.id===row.id?(active.stopping?'Pausando':'Processando no servidor'):unavailable?'Aguardando consulta':row.in_flight?'Aguardando confirmação':'Pausado'} · {row.outcomes.length}/{row.recipient_ids.length} · {count('sent')} enviados · {count('skipped')} ignorados · {count('review')} para revisão</p>
      {!finished&&!sending&&!loading&&!unavailable&&!active&&(row.in_flight?<Button disabled={Date.now()-Date.parse(row.updated_at)<120000} title="Aguarde dois minutos e atualize o histórico antes de revisar." variant="outline" size="sm" onClick={()=>action(row,'review')}>Revisar sem reenviar</Button>:<div className="flex gap-2">
        <Button disabled={!eligible} size="sm" onClick={()=>action(row,'resume')}>Retomar</Button>
        <Button size="sm" variant="outline" onClick={()=>action(row,'cancel')}>Cancelar disparo</Button></div>)}
    </article>
  })}
 </section>
 </>;
}
