import { runCampaign, campaignStep } from './src/features/crm/campaignSteps.ts';
import { manualContactPhone } from './src/features/crm/manualContactPhone.ts';

export function healthy(origin, now=Date.now()){
  const age=now-Date.parse(origin?.last_heartbeat_at ?? '');
  return origin?.status==='connected' && age>=-5000 && age<=120000;
}
async function channel(db,id){
  const {data,error}=await db.from('inbox_channel_accounts').select('id,status,last_heartbeat_at')
    .eq('id',id).eq('provider','whatsapp_web').eq('channel','whatsapp').single();
  return !error && healthy(data);
}
export async function canDispatch(db,userId){
  const {data,error}=await db.from('current_user_permissions').select('permission_key')
    .in('permission_key',['crm.manage','inbox.manage']);
  if(error||!['crm.manage','inbox.manage'].every(k=>data?.some(p=>p.permission_key===k)))return false;
  const profile=await db.from('user_profiles').select('account_type,is_active').eq('id',userId).single();
  return !profile.error && profile.data?.account_type==='internal' && profile.data?.is_active===true;
}
export function createRunner(){
  const running=new Map();
  function current(owner){const job=running.get(owner);return job?{id:job.id,stopping:job.stopping}:null}
  function pause(owner,id){
    const job=running.get(owner);
    if(!job||job.id!==id)return false;
    job.stopping=true;
    job.wake?.();
    return true;
  }
  function start(owner,row,operations){
    if(!row||!owner||row.created_by!==owner||row.cancelled||row.in_flight||
      row.outcomes.length>=row.recipient_ids.length||running.has(owner)||running.size>=24)return null;
    const job={id:row.id,stopping:false};
    running.set(owner,job);
    const done=runCampaign(row,{
      ...operations,
      stopped:()=>job.stopping,
      sleep:operations.sleep??(ms=>new Promise(resolve=>{
        const finish=()=>{clearTimeout(timer);job.wake=undefined;resolve()};
        const timer=setTimeout(finish,ms);
        job.wake=finish;
      }))
    }).finally(()=>{if(running.get(owner)===job)running.delete(owner)});
    return done;
  }
  return {current,pause,start};
}
export function validRecipient(row,lead,threads) {
  if(!lead || !Array.isArray(threads)||threads.length>1||!Number.isFinite(Date.parse(lead.updated_at))||
     !Number.isFinite(Date.parse(row.created_at))||Date.parse(lead.updated_at)>Date.parse(row.created_at))return null;
  let phone;
  try{phone=manualContactPhone(lead.whatsapp)}catch{return null}
  if(!phone)return null;
  const thread=threads[0];
  if(thread?.external_thread_id&&thread.external_thread_id!==phone.slice(1)+'@s.whatsapp.net')return null;
  return {account:thread?.channel_account_id||row.channel_id,thread};
}
async function deliver(db,row,index){
  const leadId=row.recipient_ids[index];
  const [lead,threads]=await Promise.all([
    db.from('crm_leads').select('name,email,whatsapp,updated_at').eq('id',leadId).single(),
    db.from('inbox_conversations').select('id,channel_account_id,external_thread_id').eq('channel','whatsapp').eq('lead_id',leadId).limit(2)
  ]);
  if(lead.error||threads.error)throw Error('Consulta indisponível.');
  const recipient=validRecipient(row,lead.data,threads.data);
  if(!recipient)return 'skipped';
  const {thread,account}=recipient;
  if(!await channel(db,account))throw Error('Canal indisponível.');
  const {text}=campaignStep(row,index,lead.data);
  const chat=thread?.id||'campaign-chat-'+crypto.randomUUID();
  if(!thread){
    const {error}=await db.from('inbox_conversations').insert({id:chat,lead_id:leadId,channel:'whatsapp',provider:'whatsapp_web',channel_account_id:account});
    if(error)return 'review';
  }else if(!thread.channel_account_id){
    const {error}=await db.from('inbox_conversations').update({channel_account_id:account}).eq('id',chat).is('channel_account_id',null).select('id').single();
    if(error)return 'review';
  }
  const id='campaign-'+row.id+'-'+index;
  const pending=await db.from('inbox_messages').insert({id,conversation_id:chat,provider:'whatsapp_web',direction:'outbound',type:'text',text_content:text,delivery_status:'pending'});
  if(pending.error)return 'review';
  const locked=await db.from('harpia_campaigns').select('revision').eq('id',row.id).eq('revision',row.revision)
    .eq('created_by',row.created_by).eq('in_flight',true).single();
  if(locked.error||!locked.data)return 'review';
  const {data,error}=await db.functions.invoke('whatsapp-transport',{
    body:{action:'send',type:'text',conversationId:chat,text},
    signal:AbortSignal.timeout(45000)
  });
  if(error||data?.ok!==true||!data.externalMessageId)return 'review';
  const sentAt=data.sentAt||new Date().toISOString();
  const saved=await db.from('inbox_messages').update({delivery_status:'sent',external_message_id:data.externalMessageId,updated_at:sentAt}).eq('id',id).select('id').single();
  if(saved.error)return 'review';
  const changed=await db.from('inbox_conversations').update({last_message_at:sentAt,updated_at:sentAt,transport_status:'connected'}).eq('id',chat).select('id').single();
  return changed.error?'review':'sent';
}
export function registerCampaignRoutes(app){
  const runner=createRunner();
  const path='/api/crm/campanhas';
  app.get(path,(req,res)=>res.json({active:runner.current(res.locals.owner)}));
  app.post(path+'/:id/:action',async(req,res)=>{
    const {db,owner}=res.locals;
    const {id,action}=req.params;
    if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))return res.sendStatus(400);
    if(action==='pausar')return res.sendStatus(runner.pause(owner,id)?202:409);
    if(action!=='iniciar')return res.sendStatus(404);
    const revision=Number(req.get('X-Campaign-Revision'));
    if(!Number.isSafeInteger(revision)||revision<1||req.get('X-Campaign-Confirmed')!=='yes')return res.sendStatus(400);
    if(!await canDispatch(db,owner))return res.sendStatus(403);
    const {data,error}=await db.from('harpia_campaigns').select('*').eq('created_by',owner).eq('id',id).eq('revision',revision).single();
    if(error||!data)return res.sendStatus(409);
    if(!await channel(db,data.channel_id))return res.sendStatus(422);
    const done=runner.start(owner,data,{
      change:async(row,patch)=>{
        if(patch.in_flight&&(!await canDispatch(db,owner)||!await channel(db,row.channel_id)))throw Error('Envio pausado.');
        const result=await db.from('harpia_campaigns').update(patch).eq('created_by',owner).eq('id',id).eq('revision',row.revision).select('*').single();
        if(result.error||!result.data)throw Error('Reserva indisponível.');
        return result.data;
      },
      deliver:(row,index)=>deliver(db,row,index)
    });
    if(!done)return res.sendStatus(409);
    // A falha encerra a rodada. O histórico preserva a reserva para revisão manual.
    void done.catch(()=>{});
    res.status(202).json({id,active:true});
  });
}