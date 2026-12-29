import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const result=await build({entryPoints:['src/features/crm/funnelTotals.ts'],bundle:true,platform:'node',format:'esm',write:false});
const {funnelTotals,openingStage}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
test('Resumo inclui todos os leads e soma em centavos apenas os abertos',()=>{
 const stage=(name,...values)=>({name,leads:values.map(value=>({sourceMetadata:{value}}))});
 assert.deepEqual(funnelTotals([stage('Contato',12.05,0.1,0.2,null),stage('Ganho',750),stage('Venda perdida',423)]),{total:6,abertas:4,valorAbertas:12.35});
 assert.deepEqual(funnelTotals([]),{total:0,abertas:0,valorAbertas:0});
});
test('Abrir em recusa etapa removida ou de outro funil',()=>{
 assert.equal(openingStage(['a','b'],'b'),'b');
 assert.equal(openingStage(['a','b'],'c'),'');
 assert.equal(openingStage([],null),'');
});
