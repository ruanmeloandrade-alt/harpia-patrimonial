import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const result=await build({entryPoints:['src/features/crm/funnelTotals.ts'],bundle:true,platform:'node',format:'esm',write:false});
const {funnelTotals,openingStage,unassignedLeads}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
test('Resumo inclui todos os leads e soma em centavos apenas os abertos',()=>{
 const stage=(name,...values)=>({name,leads:values.map(value=>({sourceMetadata:{value}}))});
 assert.deepEqual(funnelTotals([stage('Contato',12.05,0.1,0.2,null),stage('Ganho',750),stage('Venda perdida',423)]),{total:6,abertas:4,valorAbertas:12.35});
 assert.deepEqual(funnelTotals([]),{total:0,abertas:0,valorAbertas:0});
});
test('Kanban inclui leads sem etapa e não atribui nem conta registros de outro funil',()=>{
 const stage={id:'s',pipelineId:'p',name:'Contato'};
 const sales=[{id:1,pipelineId:'p'},{id:2,pipelineId:'p',stageId:'removida',sourceMetadata:{value:1.12}},
     {id:3,pipelineId:'p',stageId:'s',sourceMetadata:{value:9.99}},{id:4,pipelineId:'q'},{id:5}];
 const original=JSON.stringify(sales);
 const pending=unassignedLeads(sales,'p',[stage,{id:'removida',pipelineId:'q'}]);
 assert.deepEqual(pending.map(l=>l.id),[1,2]);
 assert.deepEqual(funnelTotals([{...stage,leads:[sales[2]]}],pending),{total:3,abertas:3,valorAbertas:11.11});
 assert.deepEqual(unassignedLeads(sales.slice(1),'p',[stage]).map(l=>l.id),[2]);
 assert.deepEqual(unassignedLeads(sales,'p',[]).map(l=>l.id),[1,2,3]);
 assert.equal(JSON.stringify(sales),original);
});
test('Abrir em recusa etapa removida ou de outro funil',()=>{
 assert.equal(openingStage(['a','b'],'b'),'b');
 assert.equal(openingStage(['a','b'],'c'),'');
 assert.equal(openingStage([],null),'');
});
