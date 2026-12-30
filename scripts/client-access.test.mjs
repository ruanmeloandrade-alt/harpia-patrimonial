import {test} from 'node:test';
import assert from 'node:assert/strict';
import {activeAccess,clientDestination,clientContact,loginDestination} from '../src/core/auth/clientAccess.ts';
import {internalPath} from '../src/core/router/crm-routes.ts';

test('A entrada comum aguarda o perfil e respeita o destino de cada tipo de conta',()=>{
  assert.equal(loginDestination(null,'/dashboard',internalPath),null);
  for(const page of ['', '/dashboard', '/crm/automacoes', '/configurar', '/interno/clientes']){
    assert.equal(loginDestination({account_type:'client'},page,internalPath),'/cliente');
  }
  for(const next of ['/auth','/login','/interno/entrar/','//externo.invalid','/cadastro','https://externo.invalid']){
    assert.equal(loginDestination({account_type:'internal'},next,internalPath),'/dashboard');
  }
  assert.equal(loginDestination({account_type:'internal'},'/crm/automacoes',internalPath),'/crm/automacoes');
});

const admin={id:'team',account_type:'internal',is_active:true};
const grants=new Set(['crm.manage','inbox.manage']);
test('Transição de operador para cliente descarta imediatamente perfil e acessos anteriores',()=>{
  const role=activeAccess('customer',admin,grants);
  assert.equal(role.profile,null);
  assert.equal(role.permissions.size,0);
  assert.equal(role.isInternalUser,false);
  assert.equal(role.hasPermission('crm.manage'),false);
});
test('Perfil cliente não recebe privilégios internos, mesmo que uma lista anterior ainda esteja na memória',()=>{
  const client=activeAccess('customer',{...admin,id:'customer',account_type:'client'},grants);
  assert.equal(client.profile.account_type,'client');
  assert.equal(client.hasPermission('inbox.manage'),false);
  assert.ok(activeAccess('team',admin,grants).hasPermission('crm.manage'));
  assert.equal(activeAccess('team',{...admin,is_active:false},grants).permissions.size,0);
});
test('Cadastro e login de clientes mantêm o retorno público e não entram nos atalhos internos',()=>{
  for(const page of ['/auth','/dashboard','/crm/funis-de-venda','/inbox/leads/example','/interno','/sistema','/entrar','/cadastro','/calendario','/configurar','/login']){
    assert.equal(clientDestination('?retorno='+encodeURIComponent(page),internalPath),'/cliente');
  }
  assert.equal(clientDestination('?retorno=%2Fimoveis%3Fpagina%3D2',internalPath),'/imoveis?pagina=2');
});
test('Contato do cadastro é normalizado antes de iniciar registro ou integração com o CRM',()=>{
  const value=clientContact('  Pessoa   Exemplo  ',' Pessoa@EXAMPLE.INVALID ',' (00) 00000-0000 ');
  assert.equal(value.fullName,'Pessoa Exemplo');assert.equal(value.email,'pessoa@example.invalid');
  assert.throws(()=>clientContact(' ','',''));
  assert.throws(()=>clientContact('Exemplo','pessoa@example.invalid','só texto'));
});