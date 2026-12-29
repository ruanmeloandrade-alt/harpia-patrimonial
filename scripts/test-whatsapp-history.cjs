// Renderização dos componentes reais com dados fictícios. Nenhuma função externa é chamada.
const fs=require('node:fs'),assert=require('node:assert/strict'),React=require('react');
const {renderToStaticMarkup}=require('react-dom/server');
const {transformSync}=require('esbuild');
const source=fs.readFileSync('src/features/inbox/WhatsAppHistory.tsx','utf8');
const js=transformSync(source+'\nexport {GroupThread};',{loader:'tsx',format:'cjs',jsx:'automatic'}).code;
const mod={exports:{}};
function local(name) {
 if(name==='./inbox.module.css')return {};
 if(name==='./OriginPicker')return {readOrigins:()=>{throw Error('Canal acionado')}};
 if(name==='../../core/supabase/client')return {requireSupabase:()=>{throw Error('Sem rede')}};
 if(name==='../settings/runtime-preferences')return {formatRuntimeDateTime:()=>''};
 if(['react/jsx-runtime','react','lucide-react'].includes(name))return require(name);
 throw Error(name);
}
Function('require','module','exports',js)(local,mod,mod.exports);
const {ReactionBar,WhatsAppGroups,GroupThread}=mod.exports;
const render=(component,props)=>renderToStaticMarkup(React.createElement(component,props));
const act={messageId:'message',conversationId:'conversation',manage:true,refresh:()=>{},online:false};
assert.equal(render(ReactionBar,{...act,manage:false}),'');
assert.match(render(ReactionBar,act),/disabled/);
assert.doesNotMatch(render(ReactionBar,{...act,online:true}),/disabled/);
const state=render(ReactionBar,{...act,items:[{mine:true,emoji:'👍'},{mine:false,emoji:'👍'},{mine:false,emoji:'❤️'}]});
assert.match(state,/Sua reação/);assert.match(state,/👍 2/);assert.match(state,/Reação do cliente/);
const header=render(WhatsAppGroups,{onBack:()=>{}});
assert.match(header,/Buscar grupo/);assert.match(header,/Conversas/);
const chat=render(GroupThread,{group:{subject:'Conselho',id:'one'},online:false,origin:'Canal',refresh:()=>{},back:()=>{}});
assert.match(chat,/Conselho/);assert.match(chat,/WhatsApp desconectado/);
assert.match(chat,/<button type="submit" disabled/);
console.log("Inbox • 11 verificações dos componentes renderizados sem rede.");
