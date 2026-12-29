import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transformSync} from 'esbuild';
import {prepareStageFilters,stageConditionsMatch,stageLocalTime,stageWindowMatches,configuredPeriods} from '../src/features/automations/stageRules.ts';

const worker=readFileSync('supabase/functions/automation-event-worker/index.ts','utf8').replaceAll('\r','');
const logic=readFileSync('src/features/automations/stageRules.ts','utf8').replaceAll('\r','').trim().replace(/^export /gm,'');
const edge=worker.slice(worker.indexOf('function getPath('),worker.indexOf('function normalizeHostname('));
const code=transformSync(edge+'\nexport {matches}',{loader:'ts',format:'esm'}).code;
const {matches}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const rules=[
 {field:'lead.assigneeId',operator:'equals',value:'team-A'},
 {field:'lead.tagIds',operator:'contains',value:'tag-B'},
 {field:'lead.sourceMetadata.value',operator:'gt',value:'400'},
 {field:'lead.customFields.category',operator:'equals',value:'studio'},
 {field:'lead.sourceMetadata.utm_source',operator:'equals',value:'website'}
];
const lead={assigneeId:'team-A',tagIds:['tag-B'],sourceMetadata:{value:550,utm_source:'website'},customFields:{category:'studio'}};
const config=prepareStageFilters({stageRules:JSON.stringify(rules)});
const pipeline={stageId:'visita',pipelineId:'imoveis',event:'created_or_moved',actionConfig:config};
const definition={id:'demo',status:'active',origin:'pipeline',pipeline};
const event={id:'event',event_type:'lead.created',payload:{stageId:'visita',pipelineId:'imoveis',lead}};
const windows=prepareStageFilters({activeMode:'custom',stageWindows:JSON.stringify([{days:[1,2,3],from:'09:00',to:'14:00'},{days:[6],from:'22:00',to:'02:00'}])});
test('A regra do editor coincide com a função implantável e o arquivo compila',()=>{
 assert.ok(worker.includes(logic));
 assert.ok(transformSync(worker,{loader:'ts',format:'esm'}).code.length>1000);
});
test('Servidor exige todas as condições e a etapa e o funil corretos',()=>{
 assert.equal(matches(definition,event,{}),true);
 for(const change of [{assigneeId:'team-C'},{tagIds:['tag-BA']},{customFields:{}},{sourceMetadata:{value:399,utm_source:'website'}}]){
  const payload={...event.payload,lead:{...lead,...change}};
  assert.equal(matches(definition,{...event,payload},{}),false);
 }
 for(const change of [{stageId:'outra'},{pipelineId:'outro'}])assert.equal(matches(definition,{...event,payload:{...event.payload,...change}},{}),false);
 assert.equal(matches(definition,{...event,event_type:'lead.stage_changed'},{}),true);
});
test('Períodos reconhecem dias úteis, madrugada após sábado e fuso de Brasília',()=>{
 assert.equal(stageWindowMatches(windows,2,'13:59'),true);
 assert.equal(stageWindowMatches(windows,4,'13:59'),false);
 assert.equal(stageWindowMatches(windows,6,'01:00'),false);
 assert.equal(stageWindowMatches(windows,6,'23:00'),true);
 assert.equal(stageWindowMatches(windows,0,'01:00'),true);
 assert.equal(stageWindowMatches(windows,0,'02:01'),false);
 assert.equal(stageLocalTime(windows,'America/Sao_Paulo',new Date('2026-12-29T11:59:00Z')),false);
 assert.equal(stageLocalTime(windows,'America/Sao_Paulo',new Date('2026-12-29T12:00:00Z')),true);
 assert.equal(stageLocalTime(windows,'invalid',new Date()),false);
});
test('Dados incompletos ou ilegíveis não disparam uma automação',()=>{
 assert.throws(()=>prepareStageFilters({stageRules:'[{}]'}));
 assert.throws(()=>prepareStageFilters({stageWindows:'[]',activeMode:'custom'}));
 assert.equal(stageConditionsMatch({stageRules:'error'},{lead}),false);
 assert.equal(stageWindowMatches({stageWindows:'[{}]'},1,'11:00'),false);
 assert.equal(matches({...definition,pipeline:{...pipeline,actionConfig:{...config,stageRules:'bad'}}},event,{}),false);
});
test('A versão anterior ignora o novo gatilho sem disparo indevido',()=>{
 assert.equal(config.conditionField,'lead.__stageRulesV2');
 assert.equal(matches({...definition,pipeline:{...pipeline,actionConfig:{...config,stageRules:undefined}}},event,{}),false);
 const legacy={conditionField:'lead.assigneeId',conditionOperator:'equals',conditionValue:'team-A'};
 assert.equal(matches({...definition,pipeline:{...pipeline,actionConfig:legacy}},event,{}),true);
 assert.equal(configuredPeriods({activeStart:'11:30',activeEnd:'13:30'})[0].days.length,7);
 assert.deepEqual(prepareStageFilters({...config,stageRules:'[]'}),{});
});
test('Sem tags e campos ausentes são tratados de forma explícita',()=>{
 const c=prepareStageFilters({stageRules:JSON.stringify([{field:'lead.tagIds',operator:'empty',value:''}])});
 assert.equal(stageConditionsMatch(c,{lead:{tagIds:[]}}),true);
 assert.equal(stageConditionsMatch(c,{lead}),false);
 assert.equal(stageConditionsMatch(config,{}),false);
});
