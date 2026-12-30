// Render the actual form and both protected routes with isolated account states.
// Network and the production auth client are deliberately absent from this runtime.
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {transformSync} from 'esbuild';
import React from 'react';
import * as jsx from 'react/jsx-runtime';
import {renderToStaticMarkup} from 'react-dom/server';
import * as access from '../src/core/auth/clientAccess.ts';
import * as routes from '../src/core/router/crm-routes.ts';

const render = (Component,props={}) => renderToStaticMarkup(React.createElement(Component,props));
function components(auth){
  const router={
    useAppRouter:()=>({search:'',navigate:()=>assert.fail('unexpected navigation')}),
    AppLink: props=>React.createElement('a',props),
    Navigate: ({to})=>React.createElement('span',{'data-next':to}),
  };
  const modules={'react':React,'react/jsx-runtime':jsx,'./AuthProvider':{useAuth:()=>auth},
    '../../core/auth/AuthProvider':{useAuth:()=>auth},'../../core/auth/clientAccess':access,
    '../../core/router/crm-routes':routes,'../router/router':router,'../../core/router/router':router};
  function compile(file) {
    const code=transformSync(readFileSync('src/'+file,'utf8'),{loader:'tsx',jsx:'automatic',format:'cjs'}).code;
    const mod={exports:{}};
    new Function('require','module','exports',code)(key=>{
      assert.ok(modules[key],'unexpected dependency '+key);
      return modules[key];
    },mod,mod.exports);
    return mod.exports;
  }
  modules['../../shared/components/FullPageState']=compile('shared/components/FullPageState.tsx');
  modules['./AuthCard']=compile('features/auth/AuthCard.tsx');
  return {...compile('features/auth/RegisterPage.tsx'),...compile('core/auth/guards.tsx')};
}

const common={configurationReady:true,loading:false};
test('O formulário público contém os quatro campos obrigatórios e não aparece na sessão da equipe',()=>{
  const auth={...common,isAuthenticated:false};
  const {RegisterPage}=components(auth);
  const html=render(RegisterPage);
  for(const field of ['name','email','tel','new-password']) assert.ok(html.toLowerCase().includes('autocomplete="'+field+'"'));
  assert.equal((html.match(/required=""/g)||[]).length,4);
  auth.isAuthenticated=true;auth.isInternalUser=true;
  const admin=render(RegisterPage);
  assert.match(admin,/perfil separado/);
  assert.doesNotMatch(admin,/<form/);
});

test('As rotas reais separam a conta cliente, a equipe, o perfil inativo e a visita anônima',()=>{
  const auth={...common,isAuthenticated:true};
  const {ClientRoute,InternalRoute}=components(auth);
  const view=()=>render(ClientRoute,{children:'CLIENTE_OK'});
  const team=()=>render(InternalRoute,{permission:'crm.view',children:'EQUIPE_OK'});
  const login=(type,active=true)=>Object.assign(auth,access.activeAccess('own',{id:'own',account_type:type,is_active:active},new Set(['crm.view'])));
  login('client');
  assert.equal(view(),'CLIENTE_OK');
  assert.match(team(),/ACESSO RESTRITO/);
  login('internal');
  assert.equal(team(),'EQUIPE_OK');
  assert.match(view(),/data-next="\/interno"/);
  login('client',false);
  assert.match(view(),/CONTA INATIVA/);
  auth.isAuthenticated=false;
  assert.match(view(),/data-next="\/entrar"/);
  assert.match(team(),/data-next="\/interno\/entrar"/);
});
