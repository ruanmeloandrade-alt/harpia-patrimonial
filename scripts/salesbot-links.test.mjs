import test from 'node:test';
import assert from 'node:assert/strict';
import {connectStep} from '../src/features/salesbot/connectStep.ts';

const flow=[
 {id:'start',type:'trigger',nextBlockId:'a'},
 {id:'a',type:'message',routes:{yes:'b'}},
 {id:'b',type:'condition',falseNextBlockId:'c'},
 {id:'c',type:'message'},
 {id:'d',type:'finish'}
];
test('Une saídas normais, negativas e de botão preservando a outra rota',()=>{
 assert.deepEqual(connectStep(flow,'a','route:no','d'),{routes:{yes:'b',no:'d'}});
 assert.deepEqual(connectStep(flow,'b','next','d'),{nextBlockId:'d'});
 assert.deepEqual(connectStep(flow,'a','false','d'),{falseNextBlockId:'d'});
 assert.deepEqual(flow[1].routes,{yes:'b'});
});
test('Impede ciclos por uma sequência de botões e condições',()=>{
 assert.throws(()=>connectStep(flow,'c','next','a'),/próprio/);
 assert.throws(()=>connectStep(flow,'c','route:no','c'),/próprio/);
});
test('Preserva conexão anterior e recusa destinos ou saídas inválidos',()=>{
 for(const [from,branch,to] of [['start','next','d'],['a','route:yes','d'],['b','false','d'],['c','next','start'],['c','next','missing'],['d','next','c'],['c','route:','b']]){
  assert.throws(()=>connectStep(flow,from,branch,to));
 }
});
