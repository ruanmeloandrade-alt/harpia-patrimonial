import {test} from 'node:test';
import assert from 'node:assert/strict';
import {orderedPipelines,movePipeline,duplicateTriggerDraft} from '../src/features/crm/funnelActions.ts';
test('Duplicar gatilho abre uma configuração independente sem reprocessar leads',()=>{
 const source={event:'time',value:'30m',actionConfig:{applyExisting:'1',sourceId:'site'}};
 const draft=duplicateTriggerDraft(source);
 assert.equal(draft.value,'30m');assert.deepEqual(draft.actionConfig,{sourceId:'site'});
 draft.actionConfig.sourceId='manual';
 assert.deepEqual(source.actionConfig,{applyExisting:'1',sourceId:'site'});
});
test('Cópias de entrada externa não compartilham a identificação do gatilho original',()=>{
 const source={event:'inbound_webhook',value:'original'};
 assert.equal(duplicateTriggerDraft(source,()=> 'novo').value,'novo');
 assert.equal(source.value,'original');
});
test('A ordem do operador considera somente funis atuais e respeita os limites da lista',()=>{
 const rows=[{id:'a'},{id:'b'},{id:'c'}];
 const sorted=orderedPipelines(rows,['b','x','b',null]);
 assert.deepEqual(sorted,[rows[1],rows[0],rows[2]]);
 assert.deepEqual(orderedPipelines(rows,{}),rows);
 const ids=sorted.map(row=>row.id);
 assert.deepEqual(movePipeline(ids,'b',-1),ids);
 assert.deepEqual(movePipeline(ids,'b',1),['a','b','c']);
 assert.deepEqual(movePipeline(ids,'c',-1),['b','c','a']);
 assert.deepEqual(movePipeline(ids,'x',1),ids);
 assert.deepEqual(ids,['b','a','c']);
});
