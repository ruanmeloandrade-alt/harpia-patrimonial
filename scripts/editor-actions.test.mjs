import test from 'node:test';
import assert from 'node:assert/strict';
import {openSession,replaceStep,stopOne} from '../src/features/salesbot/editorActions.ts';

const original=[
  {id:'start',type:'trigger',nextBlockId:'old'},
  {id:'old',type:'message',x:75,y:83,nextBlockId:'after',config:{message:'Before'}},
  {id:'other',type:'condition',falseNextBlockId:'old',routes:{a:'old',b:'after'}},
  {id:'after',type:'finish'},
];
const replacement={id:'fresh',type:'delay',config:{pauseMode:'timer',duration:'5m'}};
test('Troca conserva posição e redireciona entradas, sem carregar uma saída da etapa antiga',()=>{
 const next=replaceStep(original,'old',replacement);
 assert.deepEqual(next.map(x=>x.id),['start','fresh','other','after']);
 assert.equal(next[0].nextBlockId,'fresh');assert.equal(next[2].falseNextBlockId,'fresh');
 assert.deepEqual(next[2].routes,{a:'fresh',b:'after'});
 assert.deepEqual([next[1].x,next[1].y,next[1].nextBlockId],[75,83,null]);
 assert.equal(original[1].config.message,'Before');assert.equal(original[2].routes.a,'old');
});
test('Início, conflito de identificador e etapa inexistente são bloqueados',()=>{
 assert.throws(()=>replaceStep(original,'start',replacement));
 assert.throws(()=>replaceStep(original,'absent',replacement));
 assert.throws(()=>replaceStep(original,'old',{...replacement,id:'other'}));
});
const runs=[
 {id:'one',serverManaged:true,status:'paused',resumeAt:'2030-01-01',botId:'alpha',waitReply:{chat:'sample'}},
 {id:'two',serverManaged:true,status:'running',botId:'beta'},
 {id:'three',status:'completed',botId:'alpha'}
];
test('Interrupção individual remove somente uma espera do agendador',()=>{
 assert.equal(runs.filter(r=>openSession(r,'alpha')).length,1);
 const next=stopOne(runs,'alpha','one');
 assert.equal(next[0].resumeAt,undefined);assert.equal(next[0].waitReply,undefined);
 assert.equal(next[1],runs[1]);assert.equal(next[2],runs[2]);assert.equal(openSession(next[0],'alpha'),false);
 assert.equal(runs[0].resumeAt,'2030-01-01');
});
test('Não interrompe outro bot, execução encerrada ou execução fora do servidor',()=>{
 assert.throws(()=>stopOne(runs,'alpha','two'));assert.throws(()=>stopOne(runs,'alpha','three'));
 assert.throws(()=>stopOne([{...runs[0],serverManaged:false}],'alpha','one'));
});