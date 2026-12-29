import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const moduleResult=await build({entryPoints:['src/features/salesbot/previewStep.ts'],write:false,bundle:true,platform:'node',format:'esm',metafile:true});
const {previewStep}=await import('data:text/javascript;base64,'+Buffer.from(moduleResult.outputFiles[0].contents).toString('base64'));
const block=(type,config,props={})=>({id:'one',type,label:'Bloco',config,nextBlockId:'next',falseNextBlockId:'fail',...props});
const run=(b,text='',state=new Map(),push=()=>{})=>previewStep(b,text,state,push);
test('Simulador local sem dependência de banco, envio, usuários ou repositório',()=>{
 assert.deepEqual(Object.keys(moduleResult.metafile.inputs).filter(p=>/repository|supabase|inbox|runtime\.ts|transport|storage/i.test(p)),[]);
});
test('Validação aguarda resposta e usa a mesma regra do bot ativo',()=>{
 const b=block('validation',{validationType:'email'});
 assert.equal(run(b).awaiting.kind,'text');
 assert.equal(run(b,'exemplo').next,'fail');
 assert.equal(run(b,'nome@example.org').next,'next');
});
test('Condições respeitam alternativa, negação, acentos e saída negativa',()=>{
 const b=block('condition',{logic:'any',rules:[{id:'a',field:'message',operator:'contains',value:'casa'},{id:'b',field:'message',operator:'contains',value:'imóvel'}]},{routes:{a:'alpha',b:'beta'}});
 assert.equal(run(b,'IMÓVEL').next,'beta');
 assert.equal(run(b,'Casa').next,'alpha');
 assert.equal(run(b,'Oi').next,'fail');
 const c=block('condition',{logic:'all',rules:[{operator:'not_contains',field:'message',value:'parar'}]});
 assert.equal(run(c,'PARAR').next,'fail');
 assert.equal(run(c,'Olá').next,'next');
 assert.equal(run(block('condition',{rules:[{field:'leadSource'}]})).kind,'error');
});
test('Pausa temporizada e eventos não iniciam chamadas externas',()=>{
 assert.equal(run(block('delay',{duration:'2m'})).ms,120000);
 assert.equal(run(block('delay',{pauseMode:'customer_reply'})).awaiting.kind,'text');
 assert.equal(run(block('delay',{pauseMode:'audio_open'})).awaiting.kind,'buttons');
 assert.equal(run(block('delay',{duration:'inválida'})).kind,'error');
});
test('O teste percorre opções de distribuição sem persistir a posição',()=>{
 const b=block('distribution',{options:[{id:'1'},{id:'2'}],rotationIndex:0},{routes:{1:'aa',2:'bb'}});
 const state=new Map();
 assert.deepEqual([1,2,3].map(()=>run(b,'',state).next),['aa','bb','aa']);
 assert.equal(b.config.rotationIndex,0);
});
test('Mensagem local exibe botões e detecta saída solta',()=>{
 const buttons=[{id:'sim',label:'Sim'}],msgs=[];
 assert.equal(run(block('message',{message:'Continuar?',buttons}),'',new Map(),m=>msgs.push(m)).awaiting.kind,'buttons');
 assert.deepEqual(msgs[0].buttons,buttons);
 assert.equal(run(block('message',{message:'Oi'},{nextBlockId:null})).kind,'error');
 assert.equal(run(block('webhook',{})).next,'next');
 assert.equal(run(block('finish',{})).kind,'end');
});
