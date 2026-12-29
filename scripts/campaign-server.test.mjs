import test from 'node:test';
import assert from 'node:assert/strict';
import {createRunner,canDispatch,validRecipient,healthy,registerCampaignRoutes} from '../campaign-worker.mjs';
import express from 'express';
const demo={id:'demo',created_by:'a',recipient_ids:['1','2','3'],phrases:['Texto'],intervals_ms:[500],revision:1,outcomes:[],in_flight:false,cancelled:false};
const change=async(row,patch)=>({...row,...patch,revision:row.revision+1});
test('O servidor mantém a fila depois da chamada e bloqueia um segundo início',async()=>{
 const runner=createRunner();const results=[];
 const ops={change,sleep:async()=>{},deliver:async(row,i)=>{results.push(i);return 'sent'}};
 const job=runner.start('a',demo,ops);
 assert.deepEqual(runner.current('a'),{id:'demo',stopping:false});
 assert.equal(runner.current('b'),null);
 assert.equal(runner.start('a',demo,ops),null);
 assert.equal(runner.start('b',demo,ops),null);
 assert.equal(runner.pause('b','demo'),false);
 const row=await job;
 assert.deepEqual(results,[0,1,2]);assert.equal(row.outcomes.length,3);
 assert.equal(runner.current('a'),null);
});
test('Pausa no servidor preserva o andamento e retoma a partir do próximo contato',async()=>{
 const runner=createRunner();const sent=[];
 const ops={change,sleep:async()=>{},deliver:async(row,i)=>{sent.push(i);if(!i)runner.pause('a','demo');return 'sent'}};
 const row=await runner.start('a',demo,ops);
 assert.deepEqual(row.outcomes,['sent']);assert.equal(runner.current('a'),null);
 const done=await runner.start('a',row,ops);
 assert.deepEqual(sent,[0,1,2]);assert.equal(runner.start('a',done,ops),null);
});
test('Conflito de revisão, reserva em curso ou cancelamento impedem uma nova tentativa',async()=>{
 const runner=createRunner();let count=0;
 const ops={change:async()=>{throw Error('revisão')},deliver:async()=>{count++;return 'sent'}};
 await assert.rejects(runner.start('a',demo,ops),/revisão/);
 assert.equal(runner.start('a',{...demo,in_flight:true},ops),null);
 assert.equal(runner.start('a',{...demo,cancelled:true},ops),null);
 assert.equal(count,0);assert.equal(runner.current('a'),null);
});
test('Recusa permissões parciais, perfil externo e conta inativa',async()=>{
 const db=(type='internal',active=true,keys=['crm.manage','inbox.manage'])=>({from:()=>({select:()=>({
  in:async()=>({data:keys.map(permission_key=>({permission_key}))}),
  eq:()=>({single:async()=>({data:{account_type:type,is_active:active}})})
 })})});
 assert.equal(await canDispatch(db(),'a'),true);
 for(const sample of [db('client'),db('internal',false),db('internal',true,['crm.manage'])])assert.equal(await canDispatch(sample,'a'),false);
});
test('Não muda o número de origem. Ignora destinatário alterado, inválido ou ambíguo',()=>{
 const row={created_at:'2026-01-02',channel_id:'first'},lead={updated_at:'2026-01-01',whatsapp:'+5511999999999'};
 const thread={channel_account_id:'other',external_thread_id:'5511999999999@s.whatsapp.net'};
 assert.equal(validRecipient(row,lead,[thread]).account,'other');
 assert.equal(validRecipient(row,lead,[]).account,'first');
 assert.equal(validRecipient(row,lead,[thread,thread]),null);
 assert.equal(validRecipient(row,{...lead,updated_at:'2026-01-04'},[]),null);
 assert.equal(validRecipient(row,{...lead,whatsapp:'abc'},[]),null);
 assert.equal(validRecipient(row,lead,[{...thread,external_thread_id:'group@g.us'}]),null);
 const time=Date.now(),origin={status:'connected',last_heartbeat_at:new Date(time).toISOString()};
 assert.ok(healthy(origin,time));assert.equal(healthy(origin,time+125000),false);
 assert.equal(healthy({...origin,status:'disconnected'},time),false);
});
test('A rota de início não dispara sem confirmação explícita nem com conector indisponível',async t=>{
 const app=express();let calls=0;
 const id='12345678-1234-4444-8888-123456789abc';
 const db={functions:{invoke:async()=>{calls++;throw Error('proibido')}},from(name){
   const data=({user_profiles:{account_type:'internal',is_active:true},harpia_campaigns:{...demo,id},inbox_channel_accounts:{status:'disconnected'}})[name];
   const chain={select:()=>chain,eq:()=>chain,in:()=>({data:['crm.manage','inbox.manage'].map(permission_key=>({permission_key}))}),single:async()=>({data})};
   return chain;
 }};
 app.use((req,res,next)=>{res.locals.owner='a';res.locals.db=db;next()});registerCampaignRoutes(app);
 const srv=app.listen(0,'127.0.0.1');await new Promise(resolve=>srv.once('listening',resolve));
 t.after(()=>srv.close());
 const url='http://127.0.0.1:'+srv.address().port+'/api/crm/campanhas';
 const go=async headers=>(await fetch(url+'/'+id+'/iniciar',{method:'POST',headers})).status;
 assert.equal(await go({}),400);
 assert.equal(await go({'X-Campaign-Revision':'1','X-Campaign-Confirmed':'yes'}),422);
 assert.equal(calls,0);assert.deepEqual(await (await fetch(url)).json(),{active:null});
});