import {test} from 'node:test';
import assert from 'node:assert/strict';
import {activeAccess,clientContact} from '../src/core/auth/clientAccess.ts';
import {registrationOptions,registrationResult,signupClientId,synchronizeSignup} from '../src/core/auth/clientSignup.ts';

const profile={id:'first',is_active:true,account_type:'client'};
const account={id:profile.id,identities:[{}],user_metadata:{signup_source:'harpia-public-v1'}};
const confirmed={...account,email_confirmed_at:'2026-01-02T00:00:00Z'};
const session={user:confirmed,access_token:'fixture-only'};

test('Cadastro inicial envia ao Auth os campos próprios e o destino da confirmação',()=>{
  const input=clientContact(' Cliente   Exemplo ',' PESSOA@EXAMPLE.INVALID ',' +1 202 555 0100 ');
  const options=registrationOptions({...input,password:'local-only'},'https://fixture.invalid');
  assert.equal(options.email,'pessoa@example.invalid');
  assert.equal(options.options.emailRedirectTo,'https://fixture.invalid/cliente');
  assert.deepEqual(options.options.data,{full_name:'Cliente Exemplo',whatsapp:'+1 202 555 0100',signup_source:'harpia-public-v1'});
});

test('Sem sessão ou confirmação de e-mail o cadastro aguarda e não invoca o CRM',async()=>{
  const waiting=registrationResult(account,null);
  assert.equal(waiting.needsEmailConfirmation,true);
  assert.match(waiting.message,/Confirme/);
  let calls=0;
  for(const value of [null,{...session,user:account}]){
    assert.equal(signupClientId(value,profile),null);
    assert.equal(await synchronizeSignup('first',value,async()=>{calls++}),false);
  }
  assert.equal(calls,0);
});

test('Resposta mascarada para email existente e sessão divergente não concluem um novo cadastro',()=>{
  assert.equal(registrationResult({...account,identities:[]},null).ok,false);
  assert.equal(registrationResult(null,null).ok,false);
  assert.equal(registrationResult({...confirmed,id:'someone-else'},session).ok,false);
});

test('Confirmação em outro navegador e login imediato usam a identidade autenticada, sem contatos no envio',async()=>{
  assert.deepEqual(registrationResult(confirmed,session),{ok:true,needsEmailConfirmation:false});
  const clientId=signupClientId(session,profile);
  assert.equal(clientId,'first');
  let sent;
  const result=await synchronizeSignup(clientId,session,async headers=>{
    sent=headers;
    return {data:{ok:true,state:'linked'},error:null};
  });
  assert.equal(result,true);
  assert.deepEqual(sent,{'x-harpia-signup':'sync',Authorization:'Bearer fixture-only'});
});

test('Falha de rede, resposta incompleta e repetição só liberam sincronização após vínculo confirmado',async()=>{
  const attempt=callback=>synchronizeSignup('first',session,callback);
  assert.equal(await attempt(async()=>{throw Error('offline')}),false);
  assert.equal(await attempt(async()=>({error:'unavailable'})),false);
  assert.equal(await attempt(async()=>({data:{ok:true}})),false);
  assert.equal(await attempt(async()=>({data:{ok:true,state:'confirm'}})),false);
  assert.equal(await attempt(async()=>({data:{ok:true,state:'linked'}})),true);
});

test('Sessão da equipe, perfil inativo e mudança de identidade preservam o isolamento',async()=>{
  const admin={...profile,account_type:'internal'};
  assert.equal(signupClientId(session,admin),null);
  assert.equal(signupClientId(session,{...profile,is_active:false}),null);
  assert.equal(signupClientId(session,{...profile,id:'other'}),null);
  assert.equal(signupClientId({...session,user:{...confirmed,user_metadata:{}}},profile),null);
  let called=false;
  assert.equal(await synchronizeSignup('second',session,async()=>{called=true}),false);
  assert.equal(called,false);
  assert.equal(activeAccess('first',profile,new Set(['crm.manage'])).isInternalUser,false);
  assert.equal(activeAccess('first',admin,new Set(['crm.manage'])).hasPermission('crm.manage'),true);
});
