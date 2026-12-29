type Store={from:(table:string)=>any};
type Key={remoteJid?:string|null;id?:string|null;participant?:string|null;fromMe?:boolean|null};
type Message={session:string;group:string;remote:string;mine:boolean;sender:string;name?:string;kind:string;text?:string;date:string};
type Reaction={thread:string;externalId:string;actor:string;mine:boolean;emoji:string;time:number};
type ChatTarget={sessionId:string;accountId:string;groupId?:string;conversationId?:string;address:string;key?:Key};
export const groupJid=(s:string)=>/^[0-9-]{5,80}@g\.us$/.test(s);
const contact=(s:string)=>/^\d+(?::\d+)?@(?:s\.whatsapp\.net|lid)$/.test(s);
export function validReaction(s:unknown):s is string{
  return typeof s==='string'&&(s===''||s.length<=36&&/\p{Extended_Pictographic}/u.test(s)&&
    /^[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f]+$/u.test(s)&&
    Array.from(new Intl.Segmenter('pt',{granularity:'grapheme'}).segment(s)).length===1);
}
export function recoverSession(row:{status?:string;metadata?:unknown}){
  const metadata=row.metadata as {autoResume?:boolean;disconnectedByUser?:boolean}|null;
  return row.status==='connected'&&metadata?.autoResume===true&&metadata.disconnectedByUser!==true;
}
function checked<T>(value:{data:T;error:unknown}):T {
  if(value.error||!value.data)throw Error('Registro do canal indisponível.');
  return value.data;
}
export async function saveGroup(db:Store,account:string,address:string,name?:string){
  if(!account||!groupJid(address))throw Error('Grupo inválido.');
  const subject=name?.trim().slice(0,256);
  const fields={account_id:account,remote_jid:address,...(subject?{subject}:{})};
  if(!subject){
    const existing=await db.from('harpia_wa_groups').select('id').eq('account_id',account).eq('remote_jid',address).maybeSingle();
    if(existing.error)throw Error('Falha na consulta de grupo.');
    if(existing.data)return String(existing.data.id);
  }
  const saved=await db.from('harpia_wa_groups').upsert(fields,{onConflict:'account_id,remote_jid',defaultToNull:false}).select('id').single();
  return checked<{id:string}>(saved).id;
}
export async function saveMessage(db:Store,m:Message){
  if(!m.group||!m.remote||!Number.isFinite(Date.parse(m.date)))throw Error('Mensagem sem identificação.');
  const result=await db.from('harpia_wa_history').upsert({
    group_id:m.group,external_id:m.remote,author_ref:m.mine?null:m.sender||null,author_name:m.mine?null:m.name?.trim().slice(0,128)||null,
    mine:m.mine,kind:m.kind,body:m.text?.slice(0,65536)||null,sent_at:m.date
  },{onConflict:'group_id,external_id',ignoreDuplicates:true});
  if(result.error)throw Error('Não foi possível registrar o histórico.');
}
export async function saveReaction(db:Store,account:string,event:Reaction){
  if(!account||!event.externalId||!validReaction(event.emoji)||!Number.isFinite(event.time)||event.time<=0)return;
  const group=groupJid(event.thread);
  if(!group&&!contact(event.thread))return;
  const actor=event.mine?'self':group?event.actor:'contact';
  if(!event.mine&&group&&!contact(actor))return;
  const groupId=group?await saveGroup(db,account,event.thread):null;
  let conversationId=null;
  if(!group){
    const linked=await db.from('inbox_conversations').select('id').eq('channel_account_id',account)
      .eq('channel','whatsapp').eq('provider','whatsapp_web').eq('external_thread_id',event.thread).maybeSingle();
    if(linked.error||!linked.data)return;
    conversationId=linked.data.id;
  }
  const saved=await db.from('harpia_wa_reactions').upsert({
    group_id:groupId,conversation_id:conversationId,external_id:event.externalId,actor_ref:actor,
    mine:event.mine,emoji:event.emoji,reacted_at:new Date(event.time).toISOString()
  },{onConflict:'conversation_id,group_id,external_id,actor_ref'});
  if(saved.error)throw Error('Não foi possível registrar a reação.');
}
export async function resolveTarget(db:Store,body:Record<string,unknown>,action:'reaction'|'group-text'):Promise<ChatTarget>{
  const groupId=String(body.groupId||'').trim(),conversationId=String(body.conversationId||'').trim(),messageId=String(body.messageId||'').trim();
  if(Boolean(groupId)===Boolean(conversationId))throw Error('Escolha uma conversa.');
  if(action==='group-text'&&(!groupId||typeof body.text!=='string'||!body.text.trim()||body.text.length>4096))throw Error('Mensagem de grupo inválida.');
  if(action==='reaction'&&(!validReaction(body.emoji)||!messageId))throw Error('Reação inválida.');
  const row=groupId?await db.from('harpia_wa_groups').select('account_id,remote_jid').eq('id',groupId).single():
    await db.from('inbox_conversations').select('channel_account_id,external_thread_id').eq('id',conversationId)
      .eq('channel','whatsapp').eq('provider','whatsapp_web').single();
  const thread=checked<any>(row);
  const accountId=groupId?thread.account_id:thread.channel_account_id;
  const address=groupId?thread.remote_jid:thread.external_thread_id;
  if(!address||!accountId||!(groupId?groupJid(address):contact(address)))throw Error('Origem não confirmada.');
  const account=checked<any>(await db.from('inbox_channel_accounts').select('connection_id,status,last_heartbeat_at')
    .eq('id',accountId).eq('provider','whatsapp_web').eq('channel','whatsapp').single());
  const age=Date.now()-Date.parse(account.last_heartbeat_at);
  if(account.status!=='connected'||!(age>=-5000&&age<120000))throw Error('Origem desconectada.');
  const connection=checked<any>(await db.from('integration_connections').select('external_account_id,status')
    .eq('id',account.connection_id).eq('provider','whatsapp').single());
  if(connection.status!=='connected'||!connection.external_account_id)throw Error('Sessão ausente.');
  const target:ChatTarget={sessionId:connection.external_account_id,accountId,address,groupId,conversationId};
  if(action==='reaction'){
    const targetRow=groupId?await db.from('harpia_wa_history').select('external_id,mine,author_ref').eq('group_id',groupId).eq('id',messageId).single():
      await db.from('inbox_messages').select('external_message_id,direction,delivery_status,type').eq('conversation_id',conversationId).eq('id',messageId).single();
    const msg=checked<any>(targetRow);
    const mine=groupId?msg.mine:msg.direction==='outbound';
    const id=groupId?msg.external_id:msg.external_message_id;
    if(!id||(!groupId&&(!['sent','received'].includes(msg.delivery_status)||msg.type==='internal_note')))throw Error('Mensagem não confirmada.');
    if(groupId&&!mine&&!contact(msg.author_ref||''))throw Error('Participante indisponível.');
    target.key={id,remoteJid:address,fromMe:mine,...(groupId&&!mine?{participant:msg.author_ref}:{})};
  }
  return target;
}
export async function sendInteraction(db:Store,target:ChatTarget,body:Record<string,unknown>,send:(to:string,payload:any)=>Promise<string|undefined>){
  const stamp=Date.now();
  const emoji=body.emoji;
  if(target.key&&!validReaction(emoji))throw Error('Reação inválida.');
  if(!target.key&&(!target.groupId||typeof body.text!=='string'||!body.text.trim()||body.text.length>4096))throw Error('Grupo ausente.');
  const payload=target.key?{react:{key:target.key,text:emoji}}:{text:String(body.text).trim()};
  const remote=await send(target.address,payload);
  if(!remote)throw Error('Entrega sem confirmação.');
  try{
    if(target.key)await saveReaction(db,target.accountId,{thread:target.address,externalId:target.key.id!,actor:'self',mine:true,emoji:String(emoji),time:stamp});
    else await saveMessage(db,{session:target.sessionId,group:target.groupId!,remote,mine:true,sender:'',kind:'text',text:String(body.text).trim(),date:new Date(stamp).toISOString()});
  }catch{return {ok:true,recorded:false}}
  return {ok:true,recorded:true};
}

