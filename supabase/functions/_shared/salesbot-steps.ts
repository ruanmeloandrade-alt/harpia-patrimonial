import type {FlowBlock} from './salesbot-flow.ts';
type Json=Record<string,unknown>;
type Db={from:(table:string)=>any;rpc:(fn:string,args:Json)=>any;functions:{invoke:(name:string,opts:any)=>Promise<any>}};
type Result={status:'accepted'|'rejected'|'not_configured';reason?:string;data?:Json};
type Choice={id:string;label:string};
export type ReplyWait={since:string;chat:string;blockId:string;kind:'buttons'|'validation'|'reply';choices:Choice[]};
const str=(x:unknown)=>String(x??'').trim();
const ok=():Result=>({status:'accepted'});
const wait=(reason:string):Result=>({status:'not_configured',reason});
const reject=(reason:string):Result=>({status:'rejected',reason});
const rows=(x:unknown):Json[]=>Array.isArray(x)?x.filter(a=>a&&typeof a==='object'):[];
const now=()=>new Date().toISOString();
export function matchPlainSalesbotRule(
  tipo: string,
  reference: string,
  value: string,
): boolean | undefined {
  const options = reference
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (tipo === "igual") return reference.length > 0 && value === reference;
  if (tipo === "igual-lista") return options.length > 0 && options.includes(value);
  if (tipo === "contem-lista") {
    const text = value.toLocaleLowerCase();
    return options.some((phrase) => text.includes(phrase.toLocaleLowerCase()));
  }
  if (tipo === "resposta-igual") {
    let end = value.length;
    while (end > 0 && ".! ".includes(value[end - 1])) end--;
    return (
      reference.length > 0 &&
      value.slice(0, end).toLocaleLowerCase() === reference.toLocaleLowerCase()
    );
  }
  return undefined;
}
export function validationMatches(type: string, value: string, block: {config:Json}): boolean {
  const literal=matchPlainSalesbotRule(type,String(block.config.value ?? ''),value);
  if (literal !== undefined) return literal;
  if (type === 'number') return value.trim() !== '' && Number.isFinite(Number(value));
  if (type === 'exact_number') return Number(value) === Number(block.config.value);
  if (type === 'range') {
    const number = Number(value);
    return Number.isFinite(number) && number >= Number(block.config.min) && number <= Number(block.config.max);
  }
  if (type === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
  if (type === 'phone') return value.replace(/\D/g, '').length >= 10;
  if (type === 'exact_text' || type === 'letter') return value.trim().toLocaleLowerCase('pt-BR') === String(block.config.value ?? '').trim().toLocaleLowerCase('pt-BR');
  if (type === 'regex') {
    const pattern=str(block.config.value);
    // Evita custo de backtracking de expressões arbitrárias na fila.
    if (!pattern || pattern.length>96 || value.length>256 ||
        /[()|]|\\[1-9]/.test(pattern) || (pattern.match(/[+*?{]/g)||[]).length>1)
      throw Error('Use uma expressão simples ou uma validação por lista.');
    return new RegExp(pattern).test(value);
  }
  if (type === 'length') return value.length === Number(block.config.value);
  if (type === 'not_equals') return value.trim() !== String(block.config.value ?? '').trim();
  if (type === 'contains') return value.toLocaleLowerCase('pt-BR').includes(String(block.config.value ?? '').toLocaleLowerCase('pt-BR'));
  if (type === 'not_contains') return !value.toLocaleLowerCase('pt-BR').includes(String(block.config.value ?? '').toLocaleLowerCase('pt-BR'));
  return false;
}


export function choices(config:Json):Choice[]{
  const buttons=rows(config.buttons).map(row=>({id:str(row.id),label:str(row.label)}));
  if(buttons.some(b=>!b.id||!b.label)||new Set(buttons.map(b=>b.id)).size!==buttons.length)
    throw Error('Botão sem nome ou com identificador inválido.');
  return buttons;
}
export function resolveReply(w:ReplyWait,body:string){
  const text=str(body);
  if(!text)return null;
  if(w.kind!=='buttons')return {text,choice:''};
  const index=Number(text)-1;
  const exact=w.choices.find(b=>b.id===text||b.label.toLocaleLowerCase('pt-BR')===text.toLocaleLowerCase('pt-BR'));
  const item=exact||(Number.isInteger(index)?w.choices[index]:undefined);
  return item?{text,choice:item.id}:null;
}
export async function findChat(db:Db,lead?:string,chatId?:string) {
  if(!lead)return null;
  let query=db.from('inbox_conversations').select('id,lead_id,channel_account_id,external_thread_id,channel,provider')
    .eq('lead_id',lead).eq('channel','whatsapp').eq('provider','whatsapp_web');
  if(chatId)query=query.eq('id',chatId);
  const {data,error}=await query.limit(2);
  if(error||data?.length!==1||!data[0].id||data[0].lead_id!==lead||data[0].external_thread_id?.endsWith('@g.us'))return null;
  return data[0];
}
export async function nextReply(db:Db,w:ReplyWait,lead?:string) {
  const chat=await findChat(db,lead,w.chat);
  if(!chat)return null;
  const {data,error}=await db.from('inbox_messages').select('id,text_content,created_at')
    .eq('conversation_id',chat.id).eq('direction','inbound').eq('delivery_status','received').eq('type','text')
    .gt('created_at',w.since).order('created_at').limit(100);
  if(error)throw Error('Falha na leitura da resposta.');
  for(const row of data||[]){
    const match=resolveReply(w,row.text_content);
    if(match)return {...match,id:row.id,at:row.created_at};
  }
  return null;
}
export async function sendText(db:Db,executionId:string,block:FlowBlock,lead?:string,chatId?:string):
  Promise<{result:Result;pending?:ReplyWait}> {
  const cfg=block.config||{},text=str(cfg.message),buttons=choices(cfg);
  if(!text)return {result:reject('Mensagem vazia.')};
  if(cfg.attachment||cfg.mediaUrl||cfg.fileUrl)return {result:wait('O anexo requer mídia disponível no canal.')};
  const chat=await findChat(db,lead,chatId);
  if(!chat?.channel_account_id)return {result:wait('É preciso vincular uma conversa e uma origem à Hárpia.')};
  const {data:channel,error}=await db.from('inbox_channel_accounts').select('status,last_heartbeat_at')
    .eq('id',chat.channel_account_id).eq('channel','whatsapp').eq('provider','whatsapp_web').single();
  const age=Date.now()-Date.parse(channel?.last_heartbeat_at||'');
  if(error||channel?.status!=='connected'||!(age>=-5000&&age<=120000))return {result:wait('WhatsApp indisponível para esta conversa.')};
  const id='bot-'+executionId+'-'+block.id;
  const stamp=now();
  const created=await db.from('inbox_messages').insert({id,conversation_id:chat.id,provider:'whatsapp_web',direction:'outbound',type:'text',text_content:text,delivery_status:'pending'});
  if(created.error)return {result:reject('Não foi possível reservar a mensagem. Confira o histórico antes de prosseguir.')};
  // Ambiguidade após envio nunca deve provocar uma segunda entrega automática.
  const uncertain=()=>({result:reject('Envio sem confirmação completa. Confira o histórico antes de prosseguir.')});
  try{
    const {data,error}=await db.functions.invoke('whatsapp-transport',{body:{action:'send',type:'text',conversationId:chat.id,text,buttons},signal:AbortSignal.timeout(45000)});
    if(error||!data?.ok||!data.externalMessageId)return uncertain();
    const sentAt=data.sentAt||now();
    const saved=await db.from('inbox_messages').update({delivery_status:'sent',external_message_id:data.externalMessageId,updated_at:sentAt}).eq('id',id).select('id').single();
    if(saved.error)return uncertain();
    const bumped=await db.from('inbox_conversations').update({last_message_at:sentAt,updated_at:sentAt,transport_status:'connected'}).eq('id',chat.id).eq('lead_id',lead).select('id').single();
    if(bumped.error)return uncertain();
    return {result:ok(),pending:buttons.length?{since:stamp,chat:chat.id,blockId:block.id,kind:'buttons',choices:buttons}:undefined};
  }catch{return uncertain()}
}
export async function rotate(db:Db,botId:string,block:FlowBlock) {
  const key='harpia:f05:salesbots';
  for(let retry=0;retry<4;retry++){
    const {data,error}=await db.from('f05_shared_storage').select('revision,value').eq('storage_key',key).single();
    if(error)throw Error('Falha na leitura da distribuição.');
    const bot=data.value.find((b:Json)=>b.id===botId&&b.status==='active');
    const cfg=bot?.blocks.find((b:Json)=>b.id===block.id&&b.type==='distribution')?.config;
    const opts=rows(cfg?.options);
    if(!opts.length||JSON.stringify(cfg.options)!==JSON.stringify(block.config?.options))throw Error('Opções de distribuição indisponíveis ou alteradas.');
    const i=Math.max(0,Math.trunc(Number(cfg.rotationIndex)||0))%opts.length;
    const route=str(opts[i].id);
    if(!route||!block.routes?.[route])throw Error('Rota de distribuição incompleta.');
    cfg.rotationIndex=(i+1)%opts.length;
    const saved=await db.from('f05_shared_storage').update({value:data.value,revision:Number(data.revision)+1,updated_at:now(),updated_by:null})
      .eq('storage_key',key).eq('revision',data.revision).select('revision').maybeSingle();
    if(saved.error)throw Error('Não foi possível reservar a distribuição.');
    if(saved.data)return block.routes[route];
  }
  throw Error('Distribuição concorrente. Tente novamente.');
}
export function inbound(ctx:Json):string {
  return str([ctx.message,ctx.text,ctx.lastMessageText,(ctx.inbound as Json)?.text,(ctx.message as Json)?.text]
    .find(t=>typeof t==='string'&&t.trim()));
}
export async function conditionData(db:Db,leadId:string|undefined,ctx:Json) {
  if(!leadId)return ctx;
  const [lead,tags,fields]=await Promise.all([
    db.from('crm_leads').select('source,stage_id,pipeline_id').eq('id',leadId).single(),
    db.from('crm_lead_tags').select('tag_id').eq('lead_id',leadId),
    db.from('crm_lead_custom_field_values').select('field_id,value').eq('lead_id',leadId)
  ]);
  if(lead.error||tags.error||fields.error)throw Error('Falha ao consultar os dados atuais do lead.');
  return {...ctx,message:inbound(ctx),source:lead.data.source,stageId:lead.data.stage_id,
    pipelineId:lead.data.pipeline_id,tagIds:tags.data.map((t:Json)=>t.tag_id),
    customFields:Object.fromEntries(fields.data.map((f:Json)=>[f.field_id,f.value]))};
}
export async function runAction(db:Db,block:FlowBlock,executionId:string,lead?:string,chatId?:string):Promise<Result>{
  const c=block.config||{},type=block.type==='action'?str(c.actionType):block.type;
  if(!lead)return reject('Lead obrigatório.');
  const message=str(c.text);
  if(type==='reaction'){
    const emoji=str(c.emoji);
    if(!['👍','❤️','😂','😮','😢','🙏','👏','🔥','✅','👀'].includes(emoji))return reject('Escolha uma reação da lista.');
    const chat=await findChat(db,lead,chatId);
    if(!chat?.channel_account_id)return wait('Selecione a conversa individual do lead e uma origem.');
    const account=await db.from('inbox_channel_accounts').select('status,last_heartbeat_at')
      .eq('id',chat.channel_account_id).eq('channel','whatsapp').eq('provider','whatsapp_web').single();
    const age=Date.now()-Date.parse(account.data?.last_heartbeat_at||'');
    if(account.error||account.data?.status!=='connected'||!(age>=-5000&&age<120000))return wait('WhatsApp indisponível para esta conversa.');
    const incoming=await db.from('inbox_messages').select('id,external_message_id')
      .eq('conversation_id',chat.id).eq('direction','inbound').eq('delivery_status','received')
      .eq('provider','whatsapp_web').order('provider_timestamp',{ascending:false,nullsFirst:false})
      .order('created_at',{ascending:false}).order('id',{ascending:false}).limit(1).maybeSingle();
    if(incoming.error||!incoming.data?.external_message_id)return wait('A conversa não tem mensagem recebida e confirmada para reagir.');
    const unknown=()=>reject('Reação sem confirmação completa. Confira o histórico antes de prosseguir.');
    try{
      const {data,error}=await db.functions.invoke('whatsapp-transport',{
        body:{action:'reaction',conversationId:chat.id,messageId:incoming.data.id,emoji},
        signal:AbortSignal.timeout(30000),
      });
      return !error&&data?.ok===true&&data.recorded===true?ok():unknown();
    }catch{return unknown()}
  }
  if(type==='internal_comment'||type==='conversation_status'){
    const chat=await findChat(db,lead,chatId);
    if(!chat)return reject('Ação requer uma conversa individual vinculada ao lead.');
    if(type==='internal_comment'){
      if(!message)return reject('Nota interna vazia.');
      const result=await db.from('inbox_messages').insert({id:'note-'+executionId+'-'+block.id,conversation_id:chat.id,direction:'outbound',type:'internal_note',text_content:message,delivery_status:'sent'});
      return result.error?reject('Não foi possível registrar a nota interna.'):ok();
    }
    if(!['closed','open'].includes(str(c.conversationStatus)))return reject('Status de conversa inválido.');
    const result=await db.from('harpia_inbox_status').upsert({conversation_id:chat.id,closed_at:c.conversationStatus==='closed'?now():null},{onConflict:'conversation_id'});
    return result.error?reject('Falha ao alterar o status da conversa.'):ok();
  }
  if(type==='add_note'||type==='complete_task'){
    const {data,error}=await db.from('platform_module_state').select('state,revision').eq('module','crm').single();
    if(error)return reject('Falha ao consultar o CRM.');
    const state=data.state,stamp=now();
    const target=state.leads.find((l:Json)=>l.id===lead);
    if(!target)return reject('Lead não encontrado.');
    if(type==='add_note'){
      if(!message)return reject('Nota vazia.');
      target.notes=[target.notes,message].filter(Boolean).join('\n\n');
      target.updatedAt=stamp;
    }else{
      const task=state.tasks.find((t:Json)=>t.id===c.taskId&&t.leadId===lead&&t.status==='pending');
      if(!task)return reject('Tarefa pendente não encontrada neste lead.');
      task.status='done';task.updatedAt=stamp;
    }
    const saved=await db.from('platform_module_state').update({state,revision:Number(data.revision)+1,updated_at:stamp,updated_by:null})
      .eq('module','crm').eq('revision',data.revision).select('revision').single();
    return saved.error?reject('O CRM mudou durante a ação. Confira o histórico.'):ok();
  }
  if(type==='link_product'){
    const product=await db.from('catalog_items').select('id').eq('id',c.productId).is('deleted_at',null).single();
    if(product.error||!product.data)return reject('Imóvel ou produto indisponível.');
    const result=await db.from('crm_lead_products').upsert({lead_id:lead,catalog_item_id:product.data.id,relationship:'interest',quantity:1},
      {onConflict:'lead_id,catalog_item_id',ignoreDuplicates:true});
    return result.error?reject('Falha ao vincular produto.'):ok();
  }
  const action=type==='set_tag'?'add_tag':type==='tag'?(c.operation==='remove'?'remove_tag':'add_tag'):type;
  if(!['move_stage','assign_owner','create_task','update_field','add_tag','remove_tag'].includes(action))
    return wait('A ação requer um transporte ou provedor ainda indisponível.');
  const config=action==='move_stage'?{stageId:c.stageId}:action==='assign_owner'?{userId:c.userId}:
    action==='create_task'?{title:c.title,dueAt:c.dueAt}:action==='update_field'?{fieldId:c.fieldId,value:c.fieldValue}:{tagId:c.tagId};
  const {error}=await db.rpc('admin_apply_crm_automation_action',{p_lead_id:lead,p_action_type:action,p_config:config});
  return error?reject('Não foi possível aplicar a ação no CRM.'):ok();
}

export function inBusinessHours(preferences:any,date:Date):boolean {
  const zone=preferences?.regional?.timezone||'America/Sao_Paulo';
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:zone,weekday:'long',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date);
  const part=(k:string)=>parts.find(p=>p.type===k)?.value||'';
  const day=preferences?.crm?.businessHours?.[part('weekday').toLowerCase()];
  if(!day)throw Error('Configure os horários de atendimento.');
  if(!day.enabled)return false;
  const time=part('hour')+':'+part('minute');
  if(![day.start,day.end].every(s=>/^([01]\d|2[0-3]):[0-5]\d$/.test(s)))throw Error('Horário de atendimento inválido.');
  return day.start<=day.end?day.start<=time&&time<day.end:time>=day.start||time<day.end;
}
export async function pauseForHours(db:Db,mode:string) {
  const {data,error}=await db.from('organization_settings').select('preferences').eq('id',1).single();
  if(error)throw Error('Falha ao consultar horário de atendimento.');
  return inBusinessHours(data.preferences,new Date())===(mode==='during_business');
}
