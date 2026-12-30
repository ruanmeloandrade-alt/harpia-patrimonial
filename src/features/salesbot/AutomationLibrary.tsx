import {openSession} from './editorActions';
import {OpenSessions} from './OpenSessions';
import {useState} from 'react';
import {Trash2,Upload,Plus,Search,Pencil,Download,Copy,Settings} from 'lucide-react';
import type {SalesBotDefinition} from './types';
import {listSalesBotExecutions} from './executionRepository';
import {listAutomations} from '../automations/repository';
import {duplicateSalesBot,updateSalesBot,deleteSalesBot,setSalesBotStatus} from './repository';
import {AppLink} from '../../core/router/router';
import {Dialog,DialogContent,DialogTitle,DialogHeader,DialogDescription} from '../../shared/crm/dialog';
import {Button} from '../../shared/crm/button';
import '../agenda/agenda.css';
type Props={
 bots:SalesBotDefinition[];canManage:boolean;creating:boolean;error?:string;
 refresh:(id?:string)=>void;openEdit:(id:string)=>void;openNew:()=>void;importBots:(file:File)=>Promise<void>;exportBot:(bot:SalesBotDefinition)=>void
};
export function AutomationLibrary({bots,canManage,creating,error,refresh,openEdit,openNew,importBots,exportBot}:Props){
 const [sessionBot,showSessions]=useState<SalesBotDefinition>();
 const [search,setSearch]=useState(''),[selected,setSelected]=useState<Set<string>>(new Set());
 const [renamingId,setRenamingId]=useState<string|null>(null),[renameValue,setRenameValue]=useState('');
 const [dupTarget,setDupTarget]=useState<SalesBotDefinition>(),[config,setConfig]=useState<SalesBotDefinition>();
 const [notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const filtered=bots.filter(b=>b.name.toLocaleLowerCase().includes(search.toLocaleLowerCase().trim()));
 const logs=listSalesBotExecutions();
 const rules=listAutomations();
 const triggers=(id:string)=>rules.filter(r=>r.pipeline?.action==='salesbot'&&r.pipeline?.resourceId===id);
 function toggleSel(id:string){setSelected(prev=>{const next=new Set(prev);if(!next.delete(id))next.add(id);return next})}
 async function deleteSelected(){
  if(!canManage||busy||!selected.size||!window.confirm("Excluir "+selected.size+" bot(s) selecionado(s)?"))return;
  setBusy(true);setNotice('');
  try{for(const id of selected)await deleteSalesBot(id)}
  catch{setNotice('Uma exclusão falhou. Confira as dependências antes de continuar.')}
  finally{setBusy(false);setSelected(new Set());refresh()}
 }
 function modify(fn:()=>void){
  if(!canManage||busy)return;
  try{setNotice('');fn();refresh()}catch(e){setNotice(e instanceof Error?e.message:'Não foi possível salvar a alteração.')}
 }
 const commitRename=(id:string)=>{if(renamingId!==id)return;setRenamingId(null);if(renameValue.trim())modify(()=>updateSalesBot(id,{name:renameValue.trim()}))};
 const botName=(bot:SalesBotDefinition)=>bot.name;
 return <div className="hp-agenda"><div data-automation-page className="flex h-screen w-full bg-background text-foreground overflow-hidden">
   <main className="flex-1 min-w-0 overflow-y-auto bg-background">

      <header className="min-h-14 border-b border-border flex flex-wrap items-center justify-between gap-2 pl-14 pr-3 md:px-5 py-2 sticky top-0 bg-background/95 backdrop-blur z-10">
       <div className="flex items-center gap-4">
        <h1 className="text-sm font-bold uppercase tracking-widest text-foreground">Central de Automações</h1>
       </div>
{canManage&&<>
       <div className="flex items-center gap-2">
         {selected.size > 0 && (
          <button
           disabled={busy} onClick={deleteSelected}
           className="inline-flex items-center gap-1.5 text-xs text-destructive hover:opacity-80 px-3 py-1.5 border border-destructive/30 rounded"
          >
           <Trash2 className="w-3.5 h-3.5" /> Excluir ({selected.size})
          </button>
         )}
           <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-semibold uppercase tracking-wider text-foreground hover:text-primary px-3 py-1.5 border border-border rounded bg-card">
            <Upload className="w-3.5 h-3.5" /> Importar
            <input
             type="file"
             accept=".json,application/json" disabled={busy||creating} aria-label="Importar SalesBot de um arquivo JSON"
             className="hidden"
             onChange={async e=>{
                    const file=e.currentTarget.files?.[0];
                    e.currentTarget.value='';
                    if(!file||busy||creating)return;
                    setBusy(true);
                    try{await importBots(file);}finally{setBusy(false);}
                  }}
            />
           </label>
           <button
            disabled={!canManage||creating} onClick={openNew}
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary-foreground px-3 py-1.5 bg-primary hover:opacity-90 rounded"
           >
            <Plus className="w-3.5 h-3.5" /> Criar bot
           </button>
        </div>
</>}
      </header>
{(error||notice)&&<p role="alert" className="p-3 text-destructive">{notice||error}</p>}
     <div className="p-5">
       <div className="rounded-lg border border-border bg-card overflow-hidden shadow-sm">
         <div className="px-5 py-4 border-b border-border flex flex-wrap items-start justify-between gap-4">
          <div>
           <h1 className="text-base font-semibold text-card-foreground">Listagem de Salesbots</h1>
           <p className="text-xs text-muted-foreground mt-1 max-w-2xl">
             Gerencie seus bots sem código. Clique para editar fluxos, gatilhos e integrações. Métricas das execuções registradas na Hárpia.
           </p>
          </div>
         <div className="relative">
          <Search aria-hidden="true" className="w-3.5 h-3.5 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
           value={search}
           onChange={(e) => setSearch(e.target.value)}
           aria-label="Buscar bot" placeholder="Buscar bot..."
           className="bg-background border border-border rounded pl-7 pr-2 py-1.5 text-xs text-foreground w-56"
          />
         </div>
        </div>
        <div className="overflow-x-auto">
         <table className="w-full text-sm">
          <thead>
           <tr className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground border-b border-border">
            <th className="px-4 py-2.5 w-8">
             <input
              type="checkbox" aria-label="Selecionar bots"
              checked={filtered.length > 0 && filtered.every((b) => selected.has(b.id))}
              onChange={(e) =>
               setSelected(e.target.checked ? new Set(filtered.map((b) => b.id)) : new Set())
              }
             />
             </th>
             <th className="px-2 py-2.5 w-12 text-center">Ativo</th>
             <th className="px-2 py-2.5 text-left">Nome</th>
            <th className="px-2 py-2.5 text-left">Gatilhos</th>
            <th className="px-2 py-2.5 text-right">Taxa de conversão</th>
            <th className="px-2 py-2.5 text-right">Total lançado</th>
            <th className="px-4 py-2.5 text-right">Sessões ativas</th>
           </tr>
          </thead>
          <tbody>
           {filtered.length === 0 && (
            <tr>
             <td colSpan={7} className="px-4 py-12 text-center text-sm text-muted-foreground">
              Nenhum bot encontrado. Clique em{" "}
              <button disabled={!canManage||creating} onClick={openNew} className="text-primary hover:underline">
               Criar bot
              </button>{" "}
              para começar.
             </td>
            </tr>
           )}
           {filtered.map((b) => (
            <tr key={b.id} className="group border-b border-border hover:bg-muted/50 transition-colors">
             <td className="px-4 py-2.5">
              <input
               type="checkbox"
               checked={selected.has(b.id)}
               onChange={() => toggleSel(b.id)}
              />
              </td>
              <td className="px-2 py-2.5">
               <div className="flex justify-center">
<input type="checkbox" role="switch" aria-label={'Ativo · '+b.name} disabled={!canManage||busy} checked={b.status==='active'} onChange={()=>modify(()=>setSalesBotStatus(b.id,b.status==='active'?'paused':'active'))}/>
               </div>
              </td>
               <td className="px-2 py-2.5">
               <div className="inline-flex items-center gap-1.5">
                {renamingId === b.id ? (
                 <input
                  autoFocus
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  onBlur={() => commitRename(b.id)}
                  onKeyDown={(e) => {
                   if (e.key === "Enter") { e.preventDefault(); void commitRename(b.id); }
                   if (e.key === "Escape") { e.preventDefault(); setRenamingId(null); }
                  }}
                  maxLength={80}
                  className="bg-background border border-primary rounded px-2 py-1 text-xs font-semibold text-foreground w-56"
                 />
                ) : (
                 <>
                  <button
                   disabled={!canManage} onClick={() => { setRenamingId(b.id); setRenameValue(botName(b)); }}
                   className="text-muted-foreground hover:text-primary opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity p-0.5"
                   title="Renomear bot"
                  >
                   <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                   title="Editar bot" onClick={() => openEdit(b.id)}
                   className="text-xs font-semibold uppercase tracking-wider text-primary hover:opacity-80"
                  >
                   {botName(b)}
                  </button>
                 </>
                )}

                <button
                 onClick={() => { exportBot(b); }}
                 className="text-muted-foreground hover:text-primary"
                 title="Exportar bot" aria-label="Exportar bot"
                >
                 <Download className="w-3.5 h-3.5" />
                </button>
                <button
                 disabled={!canManage} onClick={() => setDupTarget(b)}
                 className="text-muted-foreground hover:text-primary"
                 title="Duplicar bot"
                >
                 <Copy className="w-3.5 h-3.5" />
                </button>
               </div>
              </td>
        <td className="px-2 py-2.5">
          <button className="inline-flex gap-1 items-center text-xs" title="Configurar" onClick={()=>setConfig(b)}><Settings/>{triggers(b.id).length} gatilhos</button>
        </td>
        <td className="px-2 py-2.5 text-right" title="Não há atribuição de venda ao bot na base atual">—</td>
        <td className="px-2 py-2.5 text-right">{logs.filter(l=>l.botId===b.id).length}</td>
        <td className="px-4 py-2.5 text-right"><button type="button" title="Sessões abertas" className="hover:underline" onClick={()=>showSessions(b)}>{logs.filter(l=>openSession(l,b.id)).length}</button></td>
      </tr>))}
     </tbody></table></div></div></div>
     {sessionBot&&<OpenSessions bot={sessionBot} canManage={canManage} close={()=>showSessions(undefined)}/>}
    {dupTarget&&<Dialog open onOpenChange={o=>{if(!o)setDupTarget(undefined)}}><DialogContent><DialogHeader><DialogTitle>Duplicar bot</DialogTitle><DialogDescription>{dupTarget.name}</DialogDescription></DialogHeader>
      <Button variant="outline" onClick={()=>setDupTarget(undefined)}>Cancelar</Button>
      <Button onClick={()=>modify(()=>{duplicateSalesBot(dupTarget.id);setDupTarget(undefined)})}>Duplicar</Button>
     </DialogContent></Dialog>}
     {config&&<Dialog open onOpenChange={o=>{if(!o)setConfig(undefined)}}><DialogContent><DialogHeader><DialogTitle>Configurar gatilhos</DialogTitle><DialogDescription>{config.name}</DialogDescription></DialogHeader>
       {triggers(config.id).map(t=><div key={t.id} className="rounded border p-2">{t.name}</div>)}
       {!triggers(config.id).length&&<p>Nenhum gatilho de etapa vinculado.</p>}
       <AppLink href="/interno/crm?automacoes=1">Configurar no Pipeline</AppLink>
       <Button onClick={()=>openEdit(config.id)}>Editar fluxo</Button>
     </DialogContent></Dialog>}
    </main></div></div>
}
