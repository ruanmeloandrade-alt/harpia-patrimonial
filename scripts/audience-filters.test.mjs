import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
async function bundle(entry){
 const result=await build({entryPoints:[entry],bundle:true,platform:'node',format:'esm',write:false});
 return import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
}
const {emptyFilters,previewAudience,audienceIssue}=await bundle('src/features/crm/audience.ts');
const {indexProducts,threadFacts,companyFields}=await bundle('src/features/crm/audienceFacts.ts');
const a={id:'a',name:'José Local',email:'x@example.invalid',whatsapp:'+12025550123',pipelineId:'p',stageId:'s',source:'portal',tagIds:['1','2'],
 createdAt:'2026-12-05T20:00:00Z',sourceMetadata:{value:350},customFields:{industry:'Comércio',org:'Exemplo'}};
const b={...a,id:'b',name:'Outra pessoa',stageId:'t',email:'',tagIds:[],sourceMetadata:{},customFields:{}};
const state={leads:[a,b],stages:[{id:'s',name:'Ganho'},{id:'t',name:'Perdido'}],tasks:[],customFieldDefinitions:[{id:'org',active:true,name:'Empresa'}]};
const thread={id:'c',leadId:'a'};
const msg={conversationId:'c',direction:'inbound',type:'text',deliveryStatus:'received',createdAt:'2026-12-05T20:03:00Z'};
const facts={companyFields:companyFields(state),products:indexProducts([{lead_id:'a',catalog_item_id:'p1',relationship:'interest'}]),
 threads:threadFacts({conversations:[thread],messages:[msg,{...msg,direction:'outbound',deliveryStatus:'failed',createdAt:'2026-12-05T20:05:00Z'}]},[{conversation_id:'c',closed_at:'2026-12-05T20:02:00Z'}])};
const select=(f,refs=facts)=>previewAudience(state,{...emptyFilters,...f},Date.now(),refs).map(x=>x.lead.id);
test('Novo público combina nome, status, data, limites inclusivos, funil, etapa e tags',()=>{
 assert.deepEqual(select({name:'jose',status:'won',min:'350,00',max:'350',pipeline:'p',stage:'s',from:'2026-12-05',to:'2026-12-05',tags:'1,2'}),['a']);
 assert.deepEqual(select({status:'lost'}),['b']);
 assert.deepEqual(select({min:'0'}),['a']);assert.deepEqual(select({max:'349'}),[]);
});
test('Filtros inválidos não liberam cálculo nem lista de disparo',()=>{
 for(const f of [{min:'20',max:'10'},{min:'abc'},{from:'2026-12-05',to:'2026-12-01'},{field:'industry',fieldOp:'eq',value:''}]){
  assert.ok(audienceIssue({...emptyFilters,...f},facts));assert.deepEqual(select(f),[]);
 }
});
test('Tags, empresa, produto e campos personalizados admitem presença, ausência e condições',()=>{
 assert.deepEqual(select({company:'yes',product:'interest',field:'industry',fieldOp:'eq',value:'comercio',tagMode:'any',tags:'1,3'}),['a']);
 assert.deepEqual(select({company:'no',product:'none',field:'industry',fieldOp:'empty',tagMode:'none',tags:'1'}),['b']);
 assert.deepEqual(select({product:'purchased'}),[]);
});
test('Conversa reabre com mensagem nova e ignora tentativas de envio que falharam',()=>{
 assert.deepEqual(select({conversation:'open',lastFrom:'inbound'}),['a']);
 assert.deepEqual(select({conversation:'none'}),['b']);
 const threads=threadFacts({conversations:[thread],messages:[msg]},[{conversation_id:'c',closed_at:'2026-12-06T00:00:00Z'}]);
 assert.deepEqual(select({conversation:'closed'},{...facts,threads}),['a']);
});
test('Não amplia uma audiência se o usuário perder acesso à origem',()=>{
 assert.deepEqual(select({conversation:'none'},{}),[]);assert.deepEqual(select({product:'none'},{}),[]);
});
test('Preserva públicos salvos e detecta telefones repetidos depois de aplicar filtros',()=>{
 assert.deepEqual(select({contact:'both'}),['a']);assert.deepEqual(select({contact:'phone',tag:'1'}),['a']);
 assert.deepEqual(previewAudience(state,emptyFilters).map(x=>x.status),['Número único','Número repetido']);
});