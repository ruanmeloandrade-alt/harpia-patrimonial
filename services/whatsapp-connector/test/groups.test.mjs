// npm run build && node --test test/groups.test.mjs. Nenhum provedor, número ou credencial é usado.
import test from 'node:test';
import assert from 'node:assert/strict';
import {validReaction,groupJid,recoverSession,resolveTarget,sendInteraction,saveGroup,saveReaction,saveMessage} from '../dist/groupHistory.js';

function sandbox(){
 const tables={
  harpia_wa_groups:[{id:'group',remote_jid:'12345@g.us',account_id:'acc',subject:'Equipe'}],
  harpia_wa_history:[{id:'g1',group_id:'group',external_id:'wa1',author_ref:'123@lid',mine:false}],
  harpia_wa_reactions:[],
  inbox_channel_accounts:[{id:'acc',provider:'whatsapp_web',channel:'whatsapp',connection_id:'conn',status:'connected',last_heartbeat_at:new Date().toISOString()}],
  integration_connections:[{id:'conn',provider:'whatsapp',external_account_id:'session',status:'connected'}],
  inbox_conversations:[{id:'conv',channel_account_id:'acc',channel:'whatsapp',provider:'whatsapp_web',external_thread_id:'123@s.whatsapp.net'}],
  inbox_messages:[{id:'m',conversation_id:'conv',external_message_id:'wa2',type:'text',delivery_status:'received',direction:'inbound'}],
 };
 return {tables,from(table){
  const entries=tables[table];let rows=entries;
  return {select(){return this},eq(k,v){rows=rows.filter(row=>row[k]===v);return this},
   maybeSingle(){return {data:rows[0],error:rows.length>1}},single(){return {data:rows[0],error:rows.length!==1}},
   upsert(fields,{onConflict,ignoreDuplicates}){
    const key=onConflict.split(','),existing=entries.find(row=>key.every(k=>row[k]===fields[k]));
    const record=existing||{id:'r'+entries.length};if(!existing)entries.push(record);
    if(!existing||!ignoreDuplicates)Object.assign(record,fields);
    rows=[record];return this;
   }
  };
 }};
}
const direct={conversationId:'conv',messageId:'m',emoji:'👍'};
const group={groupId:'group',messageId:'g1',emoji:'❤️'};

test('apenas uma sessão ativa com autorização de retorno pode reiniciar',()=>{
 for(const status of ['degraded','connecting','reauth_required','not_connected','error'])assert.equal(recoverSession({status,metadata:{autoResume:true}}),false);
 assert.equal(recoverSession({status:'connected'}),false);
 assert.equal(recoverSession({status:'connected',metadata:{autoResume:true,disconnectedByUser:true}}),false);
 assert.equal(recoverSession({status:'connected',metadata:{autoResume:true}}),true);
});
test('remoção, emoji composto e limite de uma reação',()=>{
 for(const e of ['','👍🏽','❤️','👩‍💻'])assert.equal(validReaction(e),true);
 for(const e of [null,32,' ','oi','👍🤖','❤️a'])assert.equal(validReaction(e),false);
 for(const s of ['status@broadcast','12345@newsletter','12345@lid'])assert.equal(groupJid(s),false);
});
test('o histórico é separado por origem e o reprocessamento é idempotente',async()=>{
 const db=sandbox();
 assert.equal(await saveGroup(db,'acc','12345@g.us'),'group');
 await saveGroup(db,'other','12345@g.us','Outra equipe');
 const m={session:'session',group:'group',remote:'wa1',mine:false,kind:'text',date:new Date().toISOString(),sender:'abc'};
 await saveMessage(db,m);await saveMessage(db,{...m,remote:'another',text:'Teste'});
 assert.equal(db.tables.harpia_wa_history.length,2);assert.equal(db.tables.harpia_wa_groups.length,2);
 assert.equal(db.tables.harpia_wa_groups[0].subject,'Equipe');assert.equal(db.tables.inbox_messages.length,1);
});
test('reação só alcança a mensagem da própria conversa e a origem cadastrada',async()=>{
 const db=sandbox();
 const target=await resolveTarget(db,{...direct,sessionId:'other',address:'other'},'reaction');
 assert.equal(target.sessionId,'session');assert.equal(target.address,'123@s.whatsapp.net');
 assert.equal(target.key.id,'wa2');assert.equal(target.key.fromMe,false);
 await assert.rejects(resolveTarget(db,{...direct,messageId:'unknown'},'reaction'));
 await assert.rejects(resolveTarget(db,{...direct,groupId:'group'},'reaction'));
 await assert.rejects(resolveTarget(db,{...group,messageId:'m'},'reaction'));
 await assert.rejects(resolveTarget(db,{...direct,emoji:'texto'},'reaction'));
 for(const type of ['internal_note','text']){
   Object.assign(db.tables.inbox_messages[0],{type,delivery_status:type==='text'?'pending':'sent'});
   await assert.rejects(resolveTarget(db,direct,'reaction'));
 }
});
test('sem origem ativa ou com heartbeat expirado, nenhuma mensagem pode sair',async()=>{
 const db=sandbox();
 for(const patch of [{status:'degraded'},{status:'connected',last_heartbeat_at:'2000-01-01'},{last_heartbeat_at:null}]){
  Object.assign(db.tables.inbox_channel_accounts[0],patch);
  await assert.rejects(resolveTarget(db,group,'reaction'));await assert.rejects(resolveTarget(db,{groupId:'group',text:'linha'},'group-text'));
 }
});
test('reagir, substituir e remover usam a mesma chave do participante',async()=>{
 const db=sandbox(),target=await resolveTarget(db,group,'reaction');let calls=0;
 for(const emoji of ['👍','❤️','']){
 const ack=await sendInteraction(db,target,{...group,emoji},async(to,payload)=>{
   calls++;assert.equal(to,'12345@g.us');assert.equal(payload.react.key.participant,'123@lid');
   assert.equal(payload.react.text,emoji);return 'ack';
 });
 assert.equal(ack.recorded,true);assert.equal(db.tables.harpia_wa_reactions.length,1);assert.equal(db.tables.harpia_wa_reactions[0].emoji,emoji);
 }
 assert.equal(calls,3);
});
test('uma reação por participante, sem vincular conversas de outra conta',async()=>{
 const db=sandbox(),event={thread:'12345@g.us',externalId:'wa1',actor:'123@lid',mine:false,emoji:'👍',time:Date.now()};
 for(const actor of ['123@lid','456@lid','123@lid',''])await saveReaction(db,'acc',{...event,actor});
 await saveReaction(db,'other',{...event,thread:'123@s.whatsapp.net'});
 assert.equal(db.tables.harpia_wa_reactions.length,2);
 await saveReaction(db,'acc',{...event,thread:'123@s.whatsapp.net'});
 assert.equal(db.tables.harpia_wa_reactions[2].conversation_id,'conv');
});
test('sem confirmação ou falha ao persistir, jamais há reenvio automático',async()=>{
 const db=sandbox(),body={groupId:'group',text:' Aviso '};let calls=0;
 for(const text of ['',' ','a'.repeat(4097)])await assert.rejects(resolveTarget(db,{...body,text},'group-text'));
 const target=await resolveTarget(db,body,'group-text');
 await assert.rejects(sendInteraction(db,target,body,async()=>{calls++}));
 assert.equal(db.tables.harpia_wa_history.length,1);
 const ack=await sendInteraction(db,target,body,async(_,p)=>{calls++;assert.equal(p.text,'Aviso');return 'ok'});
 assert.equal(ack.recorded,true);assert.equal(db.tables.harpia_wa_history[1].body,'Aviso');
 const failure=await sendInteraction({from(){throw Error()}},target,body,async()=>{calls++;return 'second'});
 assert.equal(failure.recorded,false);assert.equal(calls,3);
});
