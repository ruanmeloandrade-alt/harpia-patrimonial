import {test} from 'node:test';
import assert from 'node:assert/strict';
import {beginDictation,insertDictation} from '../src/features/inbox/voiceDraft.ts';

test('Ditado não ativa reconhecimento remoto em navegador sem modo local',()=>{
 let started=false;
 assert.throws(()=>beginDictation({start(){started=true}},()=>{},()=>{}),/indisponível/);
 assert.equal(started,false);
});
test('Ditado usa pt-BR, ignora parciais e repetições, descarta resultado após troca de conversa',()=>{
 const phrases=[];
 let aborted=0;
 const engine={processLocally:false,start(){assert.equal(this.processLocally,true);assert.equal(this.lang,'pt-BR')},abort(){aborted++}};
 const cancel=beginDictation(engine,str=>phrases.push(str),()=>assert.fail());
 const event={resultIndex:0,results:[{isFinal:false,0:{transcript:' Olá '}}]};
 const late=engine.onresult;
 late(event);
 assert.deepEqual(phrases,[]);
 event.results[0].isFinal=true;
 late(event);late(event);
 cancel();cancel();
 late({resultIndex:1,results:[{}, {isFinal:true,0:{transcript:'Outra conversa'}}]});
 assert.deepEqual(phrases,['Olá']);
 assert.equal(engine.onresult,null);assert.equal(aborted,1);
});
test('O ditado apenas edita o trecho selecionado do rascunho que continua visível',()=>{
 const field={isConnected:true,value:'Olá mundo!',selectionStart:4,selectionEnd:9,focus(){},setRangeText(text,start,end){
   this.value=this.value.slice(0,start)+text+this.value.slice(end);
 }};
 assert.equal(insertDictation(field,' pessoal '),true);
 assert.equal(field.value,'Olá pessoal!');
 field.isConnected=false;
 assert.equal(insertDictation(field,'texto atrasado'),false);
 assert.equal(field.value,'Olá pessoal!');
});
test('Permissão negada encerra o ditado sem enviar nem manter captura',()=>{
 const messages=[];
 const engine={processLocally:false,start(){},abort(){}};
 beginDictation(engine,()=>assert.fail(),msg=>messages.push(msg));
 engine.onerror({error:'not-allowed'});
 assert.match(messages[0],/permissão/);assert.equal(engine.onend,null);
});
