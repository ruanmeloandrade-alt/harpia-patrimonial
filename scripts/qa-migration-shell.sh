#!/usr/bin/env bash
# Execute da raiz com Python Playwright, Chromium e dependências do projeto instalados.
set -eu
export QA_DIR=$(mktemp -d)
trap 'rm -f "$QA_DIR/test.js" "$QA_DIR/test.css"; rmdir "$QA_DIR"' EXIT
node --input-type=module <<'JS'
import {build} from 'esbuild';
await build({stdin:{contents:`
import {createRoot} from 'react-dom/client';
import {InternalShell} from './src/shared/components/InternalShell';
import {PortfolioBoard} from './src/features/dashboard/PortfolioBoard';
import {RouterProvider} from './src/core/router/router';
const catalogRepository={list:async()=>[]};
createRoot(document.getElementById('root')).render(<RouterProvider><InternalShell><PortfolioBoard catalogRepository={catalogRepository}/></InternalShell></RouterProvider>);
`,loader:'tsx',resolveDir:process.cwd()},bundle:true,jsx:'automatic',outfile:process.env.QA_DIR+'/test.js',plugins:[{name:'isolated',setup(b){
b.onResolve({filter:/\/(AuthProvider|settings-service|user-preferences-service|NotificationCenter|runtime-preferences)$/},args=>({path:args.path,namespace:'test'}));
b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:`
export const useAuth=()=>({hasPermission:p=>['dashboard.view','crm.view'].includes(p)}),NotificationCenter=()=>null,getOrganizationSettings=async()=>({}),applyOrganizationRegionalPreferences=()=>{},installRuntimeLocaleObserver=()=>{},applyUserAppearance=()=>{},getUserPreferences=()=>{};
`}))
}}]});
JS
python -u - <<'PY'
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--disable-software-rasterizer'])
 for width in [390,1440]:
  p=b.new_page(viewport=dict(width=width,height=820))
  p.set_default_timeout(2700)
  p.on('pageerror',lambda e:print(str(e)[:150]))
  def handler(route):
   if route.request.url.endswith('.png'):route.fulfill(path='public/assets/brand/harpia-crest-monochrome-cropped.png')
   else:route.fulfill(body='<meta charset="utf-8"><div id="root"></div>',content_type="text/html")
  p.route('**/*',handler)
  def launch():
   p.goto('https://test.invalid/interno')
   p.add_style_tag(path=os.environ['QA_DIR']+'/test.css')
   p.add_script_tag(path=os.environ['QA_DIR']+'/test.js')
   p.locator('.hp-cards').wait_for()
  launch()
  assert p.get_by_text('Indisponível',exact=True).count()==1
  p.get_by_text('Ajustar indicadores').click()
  p.get_by_label('Rascunhos').check()
  p.get_by_text('Salvar',exact=True).click()
  if width<768:p.get_by_text('☰ Menu').click()
  p.get_by_title('Comercial').click()
  assert p.locator('a[href="/interno/crm"]').is_visible()
  assert p.locator('a[href="/interno/inbox"]').count()==0
  if width<768:
   p.keyboard.press('Escape')
   assert not p.locator('aside').is_visible()
  else:p.get_by_label("Recolher menu").click()
  launch()
  assert p.get_by_text('Rascunhos').is_visible()
  if width>768:assert p.locator('[data-compact=true]').count()==1
  print(width,'OK',p.evaluate('document.documentElement.scrollWidth'))
 b.close()
PY
