import { useEffect, useState } from 'react';
import { requireSupabase } from '../../core/supabase/client';
import { Button } from '../../shared/crm/button';
import { Dialog,DialogTitle,DialogHeader,DialogDescription,DialogContent } from '../../shared/crm/dialog';

export type Origin = {id:string;display_name:string|null;phone_number:string|null;status:string;last_heartbeat_at:string|null};
export function available(row:Origin){
 const age=Date.now()-Date.parse(row.last_heartbeat_at||'');
 return row.status==='connected'&&age>=-5000&&age<=120000;
}
export async function readOrigins(){
 const {data,error}=await requireSupabase().from('inbox_channel_accounts')
   .select('id,display_name,phone_number,status,last_heartbeat_at')
   .eq('provider','whatsapp_web').eq('channel','whatsapp').order('created_at');
 if(error)throw new Error('Não foi possível consultar os números da Hárpia.');
 return data;
}
export function OriginPicker({chatId}:{chatId:string}){
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false);
 const [reload,setReload]=useState(0);
 const [channels,setChannels]=useState<Origin[]>([]);
 const [chosen,choose]=useState(''),[bound,setBound]=useState('');
 const [error,setError]=useState('');
 useEffect(()=>{
  if(!open)return;
  let current=true;
  setBusy(true);setError('');choose('');setBound('');setChannels([]);
  void Promise.all([readOrigins(),requireSupabase().from('inbox_conversations').select('channel_account_id')
   .eq('id',chatId).eq('channel','whatsapp').single()]).then(([rows,chat])=>{
     if(!current)return;
     if(chat.error||!chat.data)throw Error();
     setBound(chat.data.channel_account_id||'');setChannels(rows);
  }).catch(()=>{if(current)setError('Não foi possível consultar a origem da conversa.')})
    .finally(()=>{if(current)setBusy(false)});
  return ()=>{current=false};
 },[chatId,open,reload]);
 async function bind(){
   if(busy||bound||!chosen)return;
   setBusy(true);setError('');
   try{
    const rows=await readOrigins();
    if(!rows.some(c=>c.id===chosen&&available(c)))throw Error();
    const {data,error}=await requireSupabase().from('inbox_conversations')
      .update({channel_account_id:chosen}).eq('id',chatId).eq('channel','whatsapp').is('channel_account_id',null)
      .select('channel_account_id').single();
    if(error||data?.channel_account_id!==chosen)throw Error();
    setChannels(rows);setBound(chosen);choose('');
   }catch{setError('Vínculo não confirmado. Atualize antes de tentar novamente.')}
   finally{setBusy(false)}
 }
 return <>
  <button type="button" onClick={()=>setOpen(true)}>WhatsApp de origem</button>
  <Dialog open={open} onOpenChange={setOpen}>
   <DialogContent><DialogHeader>
    <DialogTitle>WhatsApp de origem</DialogTitle>
    <DialogDescription>{bound?'A conversa permanece no número de origem.':'Escolha o número que atenderá esta conversa. O vínculo não envia mensagens.'}</DialogDescription>
   </DialogHeader>
   {error&&<p role="alert">{error}</p>}
   {busy?<p role="status">Aguarde…</p>:<>
    {channels.filter(c=>!bound||c.id===bound).map((c,i)=><label key={c.id} className="flex gap-2 items-center text-sm">
      <input type="radio" name="channel" disabled={!!bound||!available(c)} checked={(bound||chosen)===c.id} onChange={()=>choose(c.id)}/>
      {c.display_name||c.phone_number||'Canal '+(i+1)} · {available(c)?'Conectado':'Indisponível'}
    </label>)}
    {bound&&!channels.some(c=>c.id===bound)&&<p>Canal de origem indisponível.</p>}
    {!bound&&!channels.some(available)&&<p>Nenhum WhatsApp conectado.</p>}
   </>}
   <div className="flex gap-2 justify-end">
     <Button variant="outline" disabled={busy} onClick={()=>setReload(n=>n+1)}>Atualizar</Button>
     {!bound&&<Button disabled={!chosen||busy} onClick={()=>void bind()}>Vincular</Button>}
     <Button variant="outline" onClick={()=>setOpen(false)}>Fechar</Button>
   </div></DialogContent>
  </Dialog>
 </>;
}
