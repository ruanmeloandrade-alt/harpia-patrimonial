import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { audienceMatches, contactBlocked, classifyDashboardLead, matchPlainSalesbotRule, conversationIndicator } from '../src/core/workspace/crm.ts';
const lead={id:'one',name:'Contato',email:null,phone:null,status:'active',stage_id:'one',tags:['A'],created_at:'2026-12-01T12:00:00Z'};
assert.equal(audienceMatches(lead,{stageIds:['one'],tagsAll:['a']}),true);
assert.equal(audienceMatches(lead,{stageIds:['two']}),false);
assert.equal(audienceMatches({...lead,status:'archived'},{}),false);
assert.equal(audienceMatches(lead,{taskState:'has_open'},{tasks:new Map([['one',[{status:'pendente'}]]])}),true);
assert.equal(contactBlocked({...lead,custom_data:{do_not_contact:true}}),true);
assert.equal(matchPlainSalesbotRule('igual-lista','a\nb','b'),true);
assert.equal(matchPlainSalesbotRule('contem-lista','alugar\ncomprar','Quero ALUGAR'),true);
assert.equal(matchPlainSalesbotRule('resposta-igual','Sim','sim!'),true);
assert.equal(matchPlainSalesbotRule('igual','s','n'),false);
assert.equal(classifyDashboardLead(lead,'Vendido'),'won');
assert.equal(classifyDashboardLead(lead,'Em contato'),'open');
assert.equal(classifyDashboardLead(lead,'Perdido'),'lost');
assert.equal(conversationIndicator({lastMessageFrom:'them',unreadCount:2})?.kind,'unread');
assert.equal(conversationIndicator({lastMessageFrom:'them',opened:true})?.kind,'unanswered');
assert.equal(conversationIndicator({automation:{botActive:true}})?.kind,'bot');
const sql=readFileSync(new URL('../supabase/migrations/20261229053834_harpia_imoveis_publicados.sql',import.meta.url),'utf8');
const properties=JSON.parse(sql.split('$portfolio$')[1]);
assert.deepEqual(properties.map(p=>p.code).sort(),['BAR-ORYGEM-151','BOT-EASY-147','BOT-EASY-95']);
assert.equal(properties.flatMap(p=>p.media).length,48);
for(const p of properties){
  assert.equal(p.media.filter(m=>m.isCover).length,1);
  assert.ok(p.media.every(m=>new URL(m.url).origin==='https://harpiapatrimonial.com'));
}
console.log('OK | regras de públicos, SalesBot, funil, Inbox e dados do catálogo');