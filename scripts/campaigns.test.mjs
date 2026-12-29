import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campaignStep,runCampaign} from '../src/features/crm/campaignSteps.ts';
import {parseBroadcastRotation} from '../src/features/crm/broadcastRotation.ts';
const demo={id:'local',recipient_ids:['one','two','three'],phrases:['Oi {{nome}}','{{email}}'],intervals_ms:[500,1500],outcomes:[],in_flight:false,cancelled:false,revision:1};
const change=async (row,patch)=>({...row,...patch,revision:row.revision+1});
test('Preserva variáveis do contato e alterna intervalos decimais',()=>{
 assert.deepEqual(parseBroadcastRotation('a\nb','0,5\n1.5'),{messages:['a','b'],intervalsMs:[500,1500]});
 assert.deepEqual(campaignStep(demo,2,{name:'{{email}}',email:'fake'}),{text:'Oi {{email}}',wait:500});
 assert.throws(()=>parseBroadcastRotation('exemplo','0,4'));
 assert.throws(()=>parseBroadcastRotation('exemplo','16'));
 assert.throws(()=>parseBroadcastRotation('x\n'.repeat(51),'1'));
});
test('Só percorre os destinatários pendentes, com intervalo por posição',async()=>{
 const calls=[], waits=[];
 const result=await runCampaign({...demo,outcomes:['sent']},{change,deliver:async(_,i)=>{calls.push(i);return 'sent'},sleep:async ms=>waits.push(ms),stopped:()=>false});
 assert.deepEqual(calls,[1,2]);assert.deepEqual(waits,[1500]);assert.equal(result.outcomes.length,3);
});
test('Para na incerteza de transporte, sem repetição automática',async()=>{
 let calls=0;
 const ops={change,deliver:async()=>{calls++;throw Error('uncertain')},sleep:async()=>{},stopped:()=>false};
 const result=await runCampaign(demo,ops);
 assert.deepEqual(result.outcomes,['review']);assert.equal(calls,1);
 await assert.rejects(()=>runCampaign({...demo,in_flight:true},ops));
 await assert.rejects(()=>runCampaign(demo,{...ops,change:async()=>{throw Error('conflict')}}));
 assert.equal(calls,1);
});
test('Interrupção antes de iniciar não chama o transporte',async()=>{
 let calls=0;
 await runCampaign(demo,{change,deliver:async()=>{calls++;return 'sent'},sleep:async()=>{},stopped:()=>true});
 assert.equal(calls,0);
});
