import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

const src=[
 'export {FinancialFields,CommercialSections} from "./src/features/dashboard/CommercialSections";',
 'export {commercialInsights,initialSalesSettings} from "./src/features/dashboard/commercialInsights";',
 'export {AudienceFilters} from "./src/features/crm/AudienceFilters";',
 'export {emptyFilters} from "./src/features/crm/audience";',
 'export {OpenAISettings} from "./src/features/integrations/OpenAISettings";',
 'export {useAuth} from "./src/core/auth/AuthProvider";'
].join('\n');
const code=await build({stdin:{contents:src,resolveDir:process.cwd(),loader:'tsx'},jsx:'automatic',
  bundle:true,platform:'node',packages:'external',format:'cjs',write:false,loader:{'.css':'empty'},
  plugins:[{name:'isolated',setup(b){
   b.onResolve({filter:/\/(AuthProvider|PlatformRuntime|supabaseAICredentialVault|supabaseAIModelRuntime|aiProviderRepository|f05Storage|useF05StorageListener)$/},()=>({path:'adapter',namespace:'offline'}));
   b.onLoad({filter:/.*/,namespace:'offline'},()=>({contents:[
    "const state={hasPermission:k=>k==='integrations.manage'}; export const useAuth=()=>state;",
    "export const usePlatformRuntime=()=>({f05Ready:true});",
    "export const isF05SharedStorageReady=()=>true; export const useF05StorageListener=()=>{};",
    "export const listAIProviderProfiles=()=>[];",
    "export function deleteAIProviderProfileConfirmed(){throw Error('no write')};export const restoreAIProviderProfileConfirmed=deleteAIProviderProfileConfirmed;",
    "export class SupabaseAICredentialVault{};export class SupabaseAIModelRuntime{}"
   ].join('\n')}));
  }}]});
const box={exports:{}};
Function('require','module','exports',code.outputFiles[0].text)(createRequire(import.meta.url),box,box.exports);
const ui=box.exports,render=(component,props)=>renderToStaticMarkup(React.createElement(component,props));
const state={leads:[],pipelines:[],stages:[],tags:[],customFieldDefinitions:[],history:[],tasks:[]};
test('Renderiza a visão comercial e a configuração de receita sem inventar dados',()=>{
 const settings=ui.initialSalesSettings;
 const view=render(ui.CommercialSections,{state,settings,stats:ui.commercialInsights(state,{},settings)});
 for(const text of ['Da entrada ao fechamento','Etiquetas','Campos personalizados','Configurar Etiquetas'])assert(view.includes(text));
 const settingsPanel=render(ui.FinancialFields,{state,draft:settings});
 assert.match(settingsPanel,/Receita\/comissões e ROAS/);
});
test('Renderiza os grupos do público e restringe conversa por permissão',()=>{
 const props={state,owners:[],filters:ui.emptyFilters,facts:{},canInbox:true};
 const form=render(ui.AudienceFilters,props);
 for(const label of ['Status do lead','Nome contém','Criados de','Criados até','Valor mín.','Valor máx.','CRM · Funil','Campos personalizados','Empresa &amp; Produto','Conversa','Contato disponível','Última mensagem'])assert(form.includes(label),label);
 assert.doesNotMatch(render(ui.AudienceFilters,{...props,canInbox:false}),/Última mensagem/);
});
test('Configurar exibe conexão manual, desativa o teste sem chave e oculta o cartão sem acesso',()=>{
 const block=render(ui.OpenAISettings,{});
 assert.match(block,/Conectar OpenAI/);assert.match(block,/disabled[^>]*>Testar resposta da IA/);
 ui.useAuth().hasPermission=()=>false;
 assert.equal(render(ui.OpenAISettings,{}),'');
});