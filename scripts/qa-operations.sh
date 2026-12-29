#!/usr/bin/env bash
# Execute da raiz com Python Playwright, Chromium e dependências do projeto instalados.
set -eu
export QA_DIR=$(mktemp -d)
trap 'rm -f "$QA_DIR/test.js" "$QA_DIR/test.css"; rmdir "$QA_DIR"' EXIT
node --input-type=module <<'JS'
import {build} from 'esbuild';
await build({stdin:{contents:`
import {createRoot} from 'react-dom/client';
import {AutomationsWorkspace} from './src/features/automations/AutomationsWorkspace';
import {RouterProvider} from './src/core/router/router';
import {AudienceWorkspace} from './src/features/crm/AudienceWorkspace';
import {CalendarWorkspace} from './src/features/calendar/CalendarWorkspace';
import {WhatsAppChannels} from './src/features/integrations/WhatsAppChannels';
import {InboxWorkspace} from './src/features/inbox/InboxWorkspaceCore';
import {InboxService} from './src/features/inbox/service';
import {BrowserInboxRepository} from './src/features/inbox/repository';
const state={pipelines:[],stages:[],tags:[],customFieldDefinitions:[],tasks:[{leadId:'a',status:'pending',dueAt:'2001-01-01'}],
 leads:['Árvore','Outro','Sem telefone'].map((name,i)=>({name,id:'abc'[i],whatsapp:['21912345678','+55 21 912345678',''][i],customFields:{},tagIds:[]}))};
const service=new InboxService(new BrowserInboxRepository());
const other=service.createConversation('b');
sessionStorage.setItem('harpia:inbox:selected-conversation',other.id);
createRoot(document.getElementById('root')).render(<RouterProvider>
 <AudienceWorkspace state={state} owners={[]} canInbox canSchedule/>
 <CalendarWorkspace assignees={[]} leads={state.leads} canManage/>
 <InboxWorkspace inboxService={service} crmService={{snapshot:()=>state}}/>
 <WhatsAppChannels/><AutomationsWorkspace canManage/>
</RouterProvider>);
`,loader:'tsx',resolveDir:process.cwd()},bundle:true,define:{'import.meta.env':'{}'},jsx:'automatic',outfile:process.env.QA_DIR+'/test.js',
plugins:[{name:'fixture',setup(b){
 b.onResolve({filter:/core\/supabase\/client$/},()=>({path:'fake',namespace:'test'}));
 b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:`
 export const supabase=null,isSupabaseConfigured=false;
 window.saved=[]; window.actions=[];
 export function requireSupabase(){return {
 functions:{async invoke(name,{body}){window.actions.push(body.action);return {data:{ok:true,sessions:['1','2'].map(sessionId=>({sessionId,status:'connected'}))}}}},
 from(table){
 const data=table==='calendar_items'?window.saved:table==='inbox_channel_accounts'?[1,2,3].map(id=>({id,integration_connections:{external_account_id:String(id)},status:'connected',last_heartbeat_at:new Date(id===2?0:Date.now()).toISOString()})):[];
 return {data,select(){return this},eq(){return this},lt(){return this},gt(){return this},order(){return this},limit(){return this},
 insert(row){if(table!=='calendar_items')throw Error(table);this.row={...row,id:'event'};window.saved.push(this.row);return this},single(){return {data:this.row}}};
 }}}
 `}));
}}]});
JS
python -u - <<'PY'
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--disable-software-rasterizer'])
 for width in [390,768,1440]:
  p=b.new_page(viewport=dict(width=width,height=820))
  p.set_default_timeout(3000)
  failures=[]
  p.on('pageerror',lambda e: (failures.append(str(e)),print(str(e)[:160])))
  def handler(r):
   if r.request.url=='https://test.invalid/interno/?lead=a':r.fulfill(body='<meta charset="utf-8"><div id="root"></div>',content_type="text/html")
   else: failures.append(r.request.url);r.abort()
  p.route('**/*',handler)
  p.goto('https://test.invalid/interno/?lead=a')
  p.add_style_tag(path=os.environ['QA_DIR']+'/test.css')
  p.add_script_tag(path=os.environ['QA_DIR']+'/test.js')
  p.get_by_placeholder('Ex.: Reunião com cliente').fill('Visita')
  p.get_by_text('Salvar reunião',exact=True).click()
  p.wait_for_function('saved.length===1')
  assert p.evaluate("saved[0].lead_id==='a' && !saved[0].sync_to_google && !saved[0].guest_emails.length")
  p.get_by_text('Nenhuma conversa disponível para este contato.').wait_for()
  assert p.locator('#inbox-lead-select').input_value()=='a'
  assert p.get_by_placeholder('Selecione uma conversa para começar').is_disabled()
  section=p.locator('.hp-audience')
  assert section.locator('tbody tr').count()==3
  for label in ['Número repetido','Sem número válido','Número único']: section.get_by_text(label,exact=True).wait_for()
  section.get_by_label('Tarefas').select_option('overdue')
  section.get_by_label('Busca').fill('arvore')
  assert section.locator('tbody tr').count()==1
  assert section.get_by_text('Agendar').get_attribute('href')=='/interno/calendario?lead=a'
  assert section.get_by_text('Inbox').get_attribute('href')=='/interno/inbox?lead=a'
  section.get_by_text('Simular campanha').click()
  section.get_by_label('Mensagem de teste').fill('Olá {{nome}}!')
  section.get_by_text('Olá Árvore!',exact=True).wait_for()
  p.get_by_placeholder('Nome da automação').fill('Visita local')
  p.get_by_text('Criar automação',exact=True).click()
  p.locator('.f05-palette select').last.select_option('create_task')
  p.get_by_text('Adicionar ação',exact=True).click()
  p.get_by_placeholder('Título da tarefa').fill('Preparar visita')
  p.get_by_text('Ativar',exact=True).click()
  p.get_by_text('Pausar',exact=True).click()
  p.get_by_text('Ativar',exact=True).wait_for()
  p.get_by_text('Verificar sessões').click()
  for label in ['Conexão confirmada','Sinal desatualizado','Sessão ausente']:p.get_by_text(label).wait_for()
  assert p.evaluate('window.actions')==['list'] and not failures,failures
  print(width,'OK')
  p.close()
 b.close()
PY
