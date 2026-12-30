import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
async function bundle(entry){
 const result=await build({entryPoints:[entry],bundle:true,platform:'node',format:'esm',write:false});
 return import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
}
const {exclusiveConnection,availableModels,connectExclusive,checkReply,openAiFormat}=await bundle('src/features/integrations/openAiConnection.ts');
const key=['sk','x'.repeat(20)].join('-');
const model='gpt-4.1-mini';
const existing={id:'prior',provider:'openai',status:'ready',apiKeyConfigured:true,secretRef:'prior',model,baseUrl:''};
function fixture(){
 const events=[];
 let saved;
 return {events,options:{current:()=>saved,key,model,models:[model],
 vault:{
 inspectApiKey:async()=>({status:'identified',provider:'openai',models:[model,'gpt-image-1']}),
 saveApiKey:async p=>{events.push(['save',p.profileId]);return {status:'stored',secretRef:'dedicated'}},
 removeApiKey:async p=>{events.push(['remove',p.profileId]);return {status:'stored'}}},
 persist:async p=>{events.push(['confirm',p.id]);saved=p}}};
}
test('A configuração não escolhe um perfil pré-existente ou de outro provedor',()=>{
 assert.equal(exclusiveConnection([existing]),undefined);
 assert.equal(openAiFormat(''),false);
 assert.equal(openAiFormat('sk-ant-'+'x'.repeat(24)),false);
});
test('Só habilita modelos de texto da OpenAI e não grava a chave no perfil',async()=>{
 const {events,options}=fixture();
 assert.deepEqual(await availableModels(options.vault,key),[model]);
 assert.equal(events.length,0);
 const item=await connectExclusive(options);
 assert.notEqual(item.id,existing.id);assert.equal(exclusiveConnection([existing,item]).id,item.id);
 assert(!JSON.stringify(item).includes(key));assert.deepEqual(events.map(x=>x[0]),['save','confirm']);
 assert.equal(exclusiveConnection([{...item,baseUrl:'https://example.invalid'}]),undefined);
 await assert.rejects(connectExclusive(options));assert.equal(events.length,2);
});
test('Falha na confirmação só tenta remover a credencial recém-criada',async()=>{
 const {events,options}=fixture();
 await assert.rejects(connectExclusive({...options,persist:async()=>{throw Error('isolado')}}));
 assert.deepEqual(events.map(x=>x[0]),['save','remove']);assert.equal(events[0][1],events[1][1]);
});
test('Bloqueia o teste sem permissão e não envia contexto do CRM nem chaves',async()=>{
 const {options}=fixture();
 const item=await connectExclusive(options);
 const inputs=[],runtime={invoke:async input=>{inputs.push(input);return {status:'completed',output:'Resposta local'}}};
 await assert.rejects(checkReply(runtime,item,false));await assert.rejects(checkReply(runtime,existing,true));assert.equal(inputs.length,0);
 assert.equal(await checkReply(runtime,item,true),'Resposta local');assert.equal(inputs.length,1);
 assert.equal(inputs[0].context,undefined);assert(!JSON.stringify(inputs).includes(key));
});