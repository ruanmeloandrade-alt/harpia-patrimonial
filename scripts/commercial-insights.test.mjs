import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
async function bundle(entry){
 const result=await build({entryPoints:[entry],bundle:true,platform:'node',format:'esm',write:false});
 return import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
}
const {commercialInsights,initialSalesSettings,moneyAmount}=await bundle('src/features/dashboard/commercialInsights.ts');
const won={id:'a',createdAt:'2026-12-03T12:00:00Z',stageId:'s',pipelineId:'p',tagIds:['t'],sourceMetadata:{revenue:200,commission:10,ad_spend:35},customFields:{money:'1.000,00',number:0}};
const other={...won,id:'b',stageId:null,tagIds:[],sourceMetadata:{ad_spend:5,value:900},customFields:{}};
const data={leads:[won,other],stages:[{id:'s',name:'Venda ganha',pipelineId:'p'}],pipelines:[{id:'p',name:'Comercial'}],
 tags:[{id:'t',name:'Site'}],customFieldDefinitions:[{id:'number',name:'Total',active:true}],
 history:[{leadId:'a',type:'stage_changed',metadata:{stageId:'s'},createdAt:'2026-12-06T12:00:00Z'}]};
const period={from:'2026-12-01',to:'2026-12-30'};
const view=(changes={},settings={})=>commercialInsights({...data,...changes},period,{...initialSalesSettings,...settings});
test('Receita, comissão e ROAS usam vendas ganhas e gasto de toda a coorte',()=>{
 const result=view();
 assert.deepEqual([result.count,result.won,result.revenue,result.commissions,result.spend,result.roas],[2,1,200,10,40,5]);
});
test('Valor ausente e investimento parcial não simulam faturamento ou retorno',()=>{
 const r=view({leads:[{...won,sourceMetadata:{value:500}},other]});
 assert.equal(r.revenue,null);assert.equal(r.commissions,null);assert.equal(r.roas,null);
 assert.equal(view({leads:[]}).roas,null);
 assert.equal(view({leads:[{...won,sourceMetadata:{revenue:50,ad_spend:0}}]}).roas,null);
});
test('Indicadores configuráveis leem o valor escolhido e respeitam moeda brasileira',()=>{
 assert.equal(view({},{revenue:'money'}).revenue,1000);
 assert.equal(view({},{commissions:'number'}).commissions,0);
 assert.equal(moneyAmount('R$ 1.234,56'),1234.56);
 for(const invalid of ['1,2,3',true,null,'',-1])assert.equal(moneyAmount(invalid),null);
});
test('Etapas, tempo de fechamento, etiquetas e campos usam IDs e datas verificáveis',()=>{
 const r=view();
 assert.deepEqual(r.stageRows.map(row=>row.ids),[['b'],['a']]);
 assert.equal(r.days,3);assert.deepEqual(r.tags[0].ids,['a']);assert.deepEqual(r.custom[0].ids,['a']);
 assert.equal(view({history:[]}).days,null);
 assert.equal(view({},{stagePipeline:'outro'}).scoped,0);
});
test('O filtro comercial respeita a meia-noite de Brasília',()=>{
 assert.equal(view({leads:[{...won,createdAt:'2026-12-01T02:59:59Z'}]}).count,0);
 assert.equal(view({leads:[{...won,createdAt:'2026-12-31T02:59:59Z'}]}).count,1);
});