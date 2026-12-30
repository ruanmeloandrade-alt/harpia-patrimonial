import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

// Componentes de produção com identidade isolada. Não abre domínio nem usa serviços.
const source=[
  'export {TeamAccess} from "./src/features/auth/TeamAccess";',
  'export {RegisterPage} from "./src/features/auth/RegisterPage";',
  'export {LoginPage} from "./src/features/auth/LoginPage";',
  'export {ClientRoute,InternalRoute} from "./src/core/auth/guards";',
  'export {RouterProvider} from "./src/core/router/router";',
  'export {ListBoard} from "./src/features/crm/ListBoard";',
  'export {DictationButton} from "./src/features/inbox/DictationButton";',
  'export {IndicatorOptions} from "./src/features/dashboard/IndicatorOptions";',
  'export {useAuth} from "./src/core/auth/AuthProvider";'
].join('\n');
const bundle=await build({
  stdin:{contents:source,resolveDir:process.cwd(),loader:'tsx'},jsx:'automatic',
  bundle:true,platform:'node',packages:'external',format:'cjs',write:false,loader:{'.css':'empty'},
  plugins:[{name:'offline',setup(b){
    b.onResolve({filter:/\/AuthProvider$/},()=>({path:'identity',namespace:'offline'}));
    b.onLoad({filter:/.*/,namespace:'offline'},()=>({contents:'const state={configurationReady:true}; export const useAuth=()=>state;'}));
  }}]
});
const box={exports:{}};
Function('require','module','exports',bundle.outputFiles[0].text)(createRequire(import.meta.url),box,box.exports);
const ui=box.exports;
const mount=(page,props={},children=null,search='')=>{
  globalThis.window={location:{pathname:'/auth',search}};
  try {return renderToStaticMarkup(React.createElement(ui.RouterProvider,null,React.createElement(page,props,children)));}
  finally {delete globalThis.window;}
};
test('A entrada da equipe oferece o acesso comum e o cadastro sem alterar a recuperação',()=>{
  const login=mount(ui.TeamAccess);
  assert.match(login,/href="\/entrar"/);assert.match(login,/href="\/cadastro"/);
  const forgot=mount(ui.TeamAccess,{},null,'?mode=forgot');
  assert.match(forgot,/Enviar link/);assert.doesNotMatch(forgot,/href="\/cadastro"/);
});
test('O cadastro e o login de cliente oferecem os formulários completos',()=>{
  const reg=mount(ui.RegisterPage);
  for(const kind of ['name','email','tel','new-password'])assert(reg.toLowerCase().includes('autocomplete="'+kind+'"'));
  assert.match(reg,/Criar minha conta/);assert.match(reg,/href="\/entrar"/);
  assert.match(mount(ui.LoginPage),/href="\/cadastro"/);
});
test('O cliente ativo vê a área comum e não recebe a página interna',()=>{
  const state=ui.useAuth();
  state.isAuthenticated=true;
  state.profile={account_type:'client',is_active:true};
  assert.match(mount(ui.ClientRoute,{},'Minha área'),/Minha área/);
  const internal=mount(ui.InternalRoute,{},'CRM confidencial');
  assert.doesNotMatch(internal,/CRM confidencial/);assert.match(internal,/ACESSO RESTRITO/);
  state.profile.is_active=false;
  assert.match(mount(ui.ClientRoute,{},'Minha área'),/CONTA INATIVA/);
  delete state.profile;delete state.isAuthenticated;
});
test('Contatos sem etapa aparecem na lista e só o gestor pode movê-los',()=>{
  const props={leads:[{name:'Exemplo',id:'p1'}],stages:[{id:'s',name:'Contato'}],assignees:[],onLeadClick:()=>{}};
  const read=mount(ui.ListBoard,props);
  assert.match(read,/Sem etapa ativa/);assert.match(read,/<select[^>]*disabled/);
  assert.doesNotMatch(mount(ui.ListBoard,{...props,onMove:()=>{}}),/<select[^>]*disabled/);
});
test('Opções de indicador e ditado são controles separados do envio',()=>{
  assert.match(mount(ui.IndicatorOptions,{label:'Visitas',onConfigure:()=>{}}),/Opções do card · Visitas/);
  const voice=mount(ui.DictationButton,{active:false,busy:true,draft:{current:null}});
  assert.match(voice,/type="button"/);assert.match(voice,/disabled/);assert.match(voice,/Ditado/);
});
