// Exercita o servidor e o pacote compilado em loopback. Não usa identidade, sessão ou dados do ambiente.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const root='http://127.0.0.1:42119';
const child=spawn(process.execPath,['server.mjs'],{env:{PORT:'42119',VITE_SUPABASE_URL:process.env.VITE_SUPABASE_URL,
 VITE_SUPABASE_PUBLISHABLE_KEY:process.env.VITE_SUPABASE_PUBLISHABLE_KEY},stdio:['ignore','pipe','inherit']});
const get=path=>fetch(root+path,{redirect:'manual',signal:AbortSignal.timeout(4500)});
try{
 await Promise.race([once(child.stdout,'data',{signal:AbortSignal.timeout(8000)}),once(child,'exit').then(()=>{throw Error('Processo encerrado na inicialização')})]);
 const health=await (await get('/healthz')).json();
 assert.equal(health.service,'harpia-crm');assert.equal(health.status,'ready');
 const index=readFileSync('dist/index.html','utf8');
 assert(index.includes(health.bundle));
 const css=index.match(/href="\/(assets\/index-[\w-]+\.css)"/)?.[1];
 assert(css);
 for(const asset of [health.bundle,css]){
  const response=await get('/'+asset);assert.equal(response.status,200);
  assert(readFileSync('dist/'+asset).equals(Buffer.from(await response.arrayBuffer())));
 }
 const icon=await get('/favicon.ico');
 assert.equal(icon.status,200);
 assert.match(icon.headers.get('content-type')||'',/^image\/png/);
 assert(readFileSync('dist/assets/brand/harpia-crest-monochrome-cropped.png').equals(Buffer.from(await icon.arrayBuffer())));
 for(const asset of ['harpia-logo-white.svg','assets/brand/harpia-original-white.png','assets/brand/harpia-crest-monochrome-cropped.png']){
   const response=await get('/'+asset);
   assert.equal(response.status,200,asset);assert.match(response.headers.get('content-type')||'',/^image\//);
 }
 const pages=['auth','dashboard','calendario','crm/funis-de-venda','crm/imoveis','crm/condominios','crm/automacoes',
 'inbox/leads','inbox/leads/exemplo','configurar','crm/publicos','crm/leads','tutoriais','cadastro','recuperar-senha',
 'nova-senha','conta','entrar','cliente','interno/automatize','interno/execucoes'];
 for(const route of pages){
  const response=await get('/'+route);
  assert.equal(response.status,200,route);assert.equal(await response.text(),index,route);
 }
 for(const path of ['/api/crm/resumo','/api/crm/campanhas']) assert.equal((await get(path)).status,401);
 for(const [path,expected] of [['/','/auth'],['/inbox','/inbox/leads'],['/login','/auth'],['/empreendimentos','https://harpiapatrimonial.com/empreendimentos']]){
  const response=await get(path);assert.equal(response.status,302);assert.equal(response.headers.get('location'),expected)
 }
 console.log('Verificação HTTP isolada concluída. 21 rotas, 4 redirecionamentos, 2 APIs protegidas e arquivos JS e CSS idênticos, ícone e três imagens da marca.');
}finally{
 child.kill();
}
