import test from 'node:test';
import assert from 'node:assert/strict';
import {createRecoveryRequests, recoveryError, recoveryIdentity, recoveryUrl, waitLabel} from '../src/core/auth/recovery.ts';

function fixture() {
  let now=1000000;
  const saved=new Map();
  const storage={getItem:k=>saved.get(k),setItem:(key,value)=>saved.set(key,value)};
  const tab=()=>createRecoveryRequests(()=>storage,()=>now);
  return {tab,advance:ms=>now+=ms,saved};
}
const origin='https://crm.harpiapatrimonial.com';
const email=' pessoa@EXAMPLE.INVALID ';
test('Pedido normal usa o retorno oficial e o mesmo texto neutro para todas as contas',async()=>{
  const f=fixture(), client=f.tab();
  const result=await client.request(email,origin,async(address,options)=>{
    assert.equal(address,'pessoa@example.invalid');
    assert.deepEqual(options,{redirectTo:origin+'/nova-senha'});
    return {error:null};
  });
  assert.ok(result.ok);
  assert.match(result.message,/Se houver/);
  assert.equal(client.remaining(),60);
  assert.equal(recoveryUrl('https://alias.invalid'),origin+'/nova-senha');
  assert.equal(recoveryUrl('http://localhost:5100'),'http://localhost:5100/nova-senha');
  assert.ok([...f.saved.values()].every(value=>/^\d+$/.test(value)));
});
test('Cliques duplos, outra aba e recarga não repetem o pedido automaticamente',async()=>{
  const f=fixture(), a=f.tab(), b=f.tab();
  let calls=0;
  const send=async()=>{calls++;return {error:null}};
  const results=await Promise.all([a.request(email,origin,send),a.request(email,origin,send),b.request(email,origin,send)]);
  assert.deepEqual(results.map(x=>x.ok),[true,false,false]);
  f.advance(59999);
  assert.equal(f.tab().remaining(),1);
  f.advance(1);
  assert.equal(calls,1);
  assert.equal(f.tab().remaining(),0);
  assert.ok((await b.request(email,origin,send)).ok);
  assert.equal(calls,2);
});
test('Limite de e-mail do projeto e repetição rápida têm mensagens e prazos distintos',async()=>{
  const f=fixture(),client=f.tab();
  let calls=0;
  const send=async()=>{calls++;return {error:{status:429,code:'over_email_send_rate_limit'}}};
  const error=await client.request(email,origin,send);
  assert.equal(error.ok,false);assert.match(error.message,/limite de envios/);
  assert.equal(client.remaining(),3600);
  f.advance(3599000);
  assert.equal((await f.tab().request(email,origin,send)).ok,false);
  assert.equal(calls,1);
  f.advance(1000);
  assert.equal(f.tab().remaining(),0);
  assert.equal(recoveryError(Error('email rate limit exceeded')).seconds,3600);
  assert.equal(recoveryError({status:429,code:'over_request_rate_limit'}).seconds,60);
  assert.equal(recoveryError({status:429,retryAfter:120}).seconds,120);
  assert.match(waitLabel(62),/1 min 2 s/);
});
test('Erro transitório não revela dados do provedor nem gera envio automático',async()=>{
  const c=createRecoveryRequests(()=>{throw Error('storage disabled')});
  let calls=0;
  const result=await c.request(email,origin,async()=>{calls++;throw Error('private@example.invalid')});
  assert.equal(calls,1);
  assert.equal(result.ok,false);
  assert.ok(!result.message.includes('@'));
  assert.ok(c.remaining()>0);
});
test('A sessão comum e uma mudança de identidade nunca autorizam o formulário de nova senha',()=>{
  for(const event of ['SIGNED_IN','INITIAL_SESSION','TOKEN_REFRESHED','USER_UPDATED']){
    assert.equal(recoveryIdentity(null,event,'owner'),null);
  }
  const pending=recoveryIdentity(null,'PASSWORD_RECOVERY','owner');
  assert.equal(pending,'owner');
  assert.equal(recoveryIdentity(pending,'TOKEN_REFRESHED','owner'),'owner');
  assert.equal(recoveryIdentity(pending,'INITIAL_SESSION','owner'),'owner');
  assert.equal(recoveryIdentity(pending,'SIGNED_IN','other'),null);
  assert.equal(recoveryIdentity(pending,'USER_UPDATED','owner'),null);
  assert.equal(recoveryIdentity(pending,'SIGNED_OUT'),null);
});
