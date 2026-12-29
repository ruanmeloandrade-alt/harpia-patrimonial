#!/usr/bin/env bash
# Execute da raiz com Python Playwright, Chromium e dependências do projeto instalados.
set -eu
export QA_DIR=$(mktemp -d)
trap 'rm -f "$QA_DIR/test.js" "$QA_DIR/test.css"; rmdir "$QA_DIR"' EXIT
node --input-type=module <<'JS'
import {build} from 'esbuild';
await build({stdin:{contents:`
import {createRoot} from 'react-dom/client';
import {ActivityReport} from './src/features/dashboard/ActivityReport';
import { CrmWorkspace } from './src/features/crm/CrmWorkspaceCore';
import { CrmService } from './src/features/crm/service';
import { BrowserCrmRepository } from './src/features/crm/repository';
import { RouterProvider } from './src/core/router/router';
const service=new CrmService(new BrowserCrmRepository());
if (!service.snapshot().pipelines.length) {
 const pipe=service.createPipeline('Teste local');
 const stage=service.createStage(pipe.id,'Entrada');
 service.createStage(pipe.id,'Visita');
 service.createLead({name:'Árvore',pipelineId:pipe.id,stageId:stage.id});
}
createRoot(document.getElementById('root')).render(<RouterProvider><div className="hp-board hp-activity"><ActivityReport service={service} assignees={[]}/></div><CrmWorkspace service={service}/></RouterProvider>);
`,loader:'tsx',resolveDir:process.cwd()},bundle:true,define:{'import.meta.env':'{}'},jsx:'automatic',outfile:process.env.QA_DIR+'/test.js'});

JS
python -u - <<'PY'
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--disable-software-rasterizer'])
 for width in [390,768,1440]:
  p=b.new_page(viewport=dict(width=width,height=820))
  p.set_default_timeout(2700)
  p.on('pageerror',lambda e:print(str(e)[:150]))
  def handler(route):
   if route.request.url.endswith('.png'):route.fulfill(path='public/assets/brand/harpia-original-white.png')
   else:route.fulfill(body='<meta charset="utf-8"><div id="root"></div>',content_type="text/html")
  p.route('**/*',handler)
  def launch():
   p.goto('https://test.invalid/interno')
   p.add_style_tag(path=os.environ['QA_DIR']+'/test.css')
   p.add_script_tag(path=os.environ['QA_DIR']+'/test.js')
   p.get_by_role('button',name='Lista',exact=True).wait_for()
  launch()
  p.get_by_text('1 novo contato',exact=False).wait_for()
  p.get_by_label('Período do relatório').select_option('yesterday')
  p.get_by_text('0 novos contatos',exact=False).wait_for()
  p.get_by_label('Período do relatório').select_option('custom')
  p.locator('input[type=date]').first.fill('2026-10-01')
  p.locator('input[type=date]').last.fill('2026-09-01')
  p.get_by_role('alert').wait_for()
  p.get_by_role('button',name='Lista',exact=True).click()
  p.get_by_label('Localizar contato').fill('arvore')
  p.get_by_label('Etapa de Árvore').select_option(label='Visita')
  launch()
  assert p.get_by_label('Etapa de Árvore').locator('option:checked').inner_text()=='Visita'
  p.get_by_role('button',name='Kanban',exact=True).click()
  p.get_by_role('button',name='Automatize',exact=True).click()
  p.locator('button[class*="stageTriggerEmpty"]').first.click()
  assert not p.get_by_text('Executar Agente IA').count()
  p.get_by_role('dialog').get_by_text('SalesBot',exact=True).first.click()
  p.get_by_text('Escolher SalesBot',exact=True).first.wait_for()
  print(width,'OK CRM lista, filtro, mudança, persistência local, Kanban e gatilho SalesBot')
 b.close()
PY
