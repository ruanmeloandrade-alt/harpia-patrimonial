import {funnelTotals} from './funnelTotals';
import { useState, useRef, useEffect } from "react";
import { QueryClient,QueryClientProvider } from "@tanstack/react-query";
import { Plus, Search, ChevronDown, ChevronUp, UserPlus, Zap, Route as PipelinePathIcon, Trash2, Copy, Check, X } from "lucide-react";
import { cn } from "../../shared/crm/utils";
import { Button } from "../../shared/crm/button";
import { Input } from "../../shared/crm/input";
import { CrmManagerButton } from "./CrmManagerButton";
import type {Lead,PipelineStage,Pipeline} from "./domain";
import "../agenda/agenda.css";
type Funnel = Pipeline & {pending:Lead[];stages:Array<PipelineStage & {leads:Lead[]}>};
type Props={
 funnels:Funnel[];funnelId?:string;setFunnelId:(id:string)=>void;
 onMove?:(id:string,step:-1|1)=>void;
 onRename:(id:string,name:string)=>void;onCreate:()=>void;onDelete:(id:string)=>void;
 canManage:boolean; view:"kanban"|"list"; setView:(v:"kanban"|"list")=>void;
 query:string;setQuery:(q:string)=>void;order:string;setOrder:(order:string)=>void;
 stageAtOpen:string;setStageAtOpen:(stage:string)=>void;
 openNewLead:()=>void;enterAutomatize:()=>void;editing:boolean;onDuplicate:()=>void;onExit:()=>void
};
export function FunnelHeader(props:Props){
 const [client]=useState(()=>new QueryClient({defaultOptions:{queries:{retry:1}}}));
 const {funnels,funnelId,setFunnelId,canManage,view,setView,query,setQuery,openNewLead,enterAutomatize,order,setOrder}=props;
 const funnel=funnels.find(f=>f.id===funnelId);
 const summary=funnelTotals(funnel?.stages??[],funnel?.pending);
 const formatBRL=(n:number)=>n.toLocaleString("pt-BR",{currency:"BRL",style:"currency"});
 return <QueryClientProvider client={client}><div className="hp-agenda hp-funnel">
<div className="fluxo-funnel-header border-b border-border bg-card">
 <div className="px-5 py-2.5 flex flex-wrap items-center gap-2">
 <div className="flex items-center gap-2 min-w-0">
 <h1 className="text-sm font-semibold tracking-tight truncate">
 Pipeline
 </h1>
 </div>

 <FunnelSelector funnels={funnels} currentId={funnelId||""} onChange={setFunnelId}
 editable={props.editing&&canManage} onRename={props.onRename} onCreate={canManage?props.onCreate:undefined}
 onMove={canManage?props.onMove:undefined} onDelete={canManage?props.onDelete:undefined}/>
<div className="hidden md:flex items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
 <span className="font-semibold text-foreground">{summary.total}</span> {summary.total===1?'lead':'leads'}
 <span className="text-muted-foreground/40">·</span>
 <span className="font-semibold text-foreground">{summary.abertas}</span> {summary.abertas===1?'aberta':'abertas'}
 <span className="text-muted-foreground/40">·</span>
 <span className="font-semibold text-foreground">{formatBRL(summary.valorAbertas)}</span> em aberto
 {props.editing && (
 <span className="ml-2 text-primary font-semibold">· edição do funil</span>
 )}
 </div>
 <div className="flex-1"/>
 {!props.editing?<>
<div className="relative">
 <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
 <Input
 value={query}
 onChange={(e) => setQuery(e.target.value)}
 placeholder="Buscar nome, empresa, tag ou mensagem"
 className="h-8 w-64 pl-8 text-xs"
 />
 </div>

 <label className="inline-flex items-center gap-1 text-xs">Ordenar<select aria-label="Ordenar leads" className="h-8 rounded border bg-background px-2" value={order} onChange={e=>setOrder(e.target.value)}><option value="recent">Mais recentes</option><option value="old">Mais antigos</option><option value="contact">Última mensagem recebida</option></select></label>
 <label className="inline-flex items-center gap-1 text-xs">Abrir em
   <select aria-label="Abrir em" className="h-8 max-w-40 rounded border bg-background px-2" value={props.stageAtOpen} onChange={e=>props.setStageAtOpen(e.target.value)}>
    <option value="">Primeira etapa</option>
    {funnel?.stages.slice().sort((a,b)=>a.position-b.position).map(stage=><option value={stage.id} key={stage.id}>{stage.name}</option>)}
   </select>
 </label>
 <div className="flex items-center gap-2 max-sm:flex-wrap">
 <div role="group" aria-label="Visualização do Pipeline" className="inline-flex gap-1">
        {(["kanban", "list"] as const).map(option => (
          <Button key={option} size="sm" variant={view === option ? "default" : "outline"}
            aria-pressed={view === option} onClick={() => setView(option)}>
            {option === "kanban" ? "Kanban" : "Lista"}
          </Button>
        ))}
      </div>
      <Button
        variant="outline"
        size="sm"
        className="h-8 text-xs gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90"
        onClick={openNewLead}
        disabled={!funnel || !canManage}
      >
        <UserPlus className="w-3.5 h-3.5" /> Novo cliente
      </Button>
      <Button
        size="sm"
        onClick={enterAutomatize}
        className="h-8 text-xs gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90"
      >
        <Zap className="w-3.5 h-3.5" /> Automações
      </Button>
      {canManage&&<CrmManagerButton pipeline={funnel} onCreate={props.onCreate} onManage={enterAutomatize}/>}
 </div></>:<div className="flex flex-wrap items-center gap-2">
 <Button type="button" variant="outline" size="sm" onClick={props.onDuplicate}><Copy className="size-4"/>Duplicar</Button>
 <Button type="button" variant="outline" size="sm" onClick={props.onExit}><X className="size-4"/>Voltar</Button>
 </div>}
 </div></div></div></QueryClientProvider>
}
function FunnelSelector({
 funnels,
 currentId,
 onChange,
 editable = false,
 onRename,
 onCreate,
 onMove,
 onDelete,
}: {
 funnels: Funnel[];
 currentId: string;
 onChange: (id: string) => void;
 editable?: boolean;
 onRename?: (id: string, name: string) => void | Promise<void>;
 onCreate?: () => void;
 /** Preferência de ordem do operador neste navegador. */
 onMove?: (id: string, dir: -1 | 1) => void | Promise<void>;
 /** Exclui um funil vazio (sem leads). */
 onDelete?: (id: string) => void | Promise<void>;

}) {
 const current = funnels.find((f) => f.id === currentId);
 const [draft, setDraft] = useState(current?.name ?? "");
 const [open, setOpen] = useState(false);
 const wrapRef = useRef<HTMLDivElement | null>(null);
 useEffect(() => { setDraft(current?.name ?? ""); }, [current?.id, current?.name]);

 useEffect(() => {
  if (!open) return;
  function onDocClick(e: MouseEvent) {
   if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
  }
  function onEsc(e: KeyboardEvent) { if (e.key === "Escape") setOpen(false); }
  document.addEventListener("mousedown", onDocClick);
  document.addEventListener("keydown", onEsc);
  return () => {
   document.removeEventListener("mousedown", onDocClick);
   document.removeEventListener("keydown", onEsc);
  };
 }, [open]);

 const createButton = onCreate ? (
  <button
   type="button"
   onClick={onCreate}
   title="Adicionar novo funil"
   aria-label="Adicionar novo funil"
   className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:text-primary hover:border-primary/40 hover:bg-accent transition-colors"
  >
   <Plus className="w-3.5 h-3.5" />
  </button>
 ) : null;

 /** Sanfona com a lista de funis: setinhas de reordenar aparecem no hover de cada linha. */
 const dropdown = (
  <div ref={wrapRef} className="relative">
   <button
    type="button"
    onClick={() => setOpen((v) => !v)}
    className="h-8 inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 justify-center text-center text-xs font-medium hover:bg-accent transition-colors relative max-w-[13rem]"
    title="Trocar de funil"
   >
    <span className="truncate">{current?.name ?? "Funil"}</span>
   </button>

   {open && (
    <div className="absolute left-0 top-full z-50 mt-1 w-[19rem] rounded-md border border-border bg-popover p-1 shadow-lg">
     <div className="max-h-72 overflow-y-auto">
      {funnels.map((f, i) => (
       <div
        key={f.id}
        className={cn(
         "group/row flex items-center gap-1 rounded-md px-1 py-0.5",
         f.id === currentId ? "bg-primary/10" : "hover:bg-accent",
        )}
       >
        <button
         type="button"
         disabled={i === 0 || !onMove}
         onClick={(e) => { e.stopPropagation(); void onMove?.(f.id, -1); }}
         title={i === 0 ? "Já é o primeiro da fila" : "Mover para cima"}
         aria-label="Mover funil para cima"
         className={cn(
          "h-6 w-6 shrink-0 inline-flex items-center justify-center rounded transition-opacity",
          "opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100",
          i === 0 || !onMove
           ? "text-muted-foreground/30 cursor-not-allowed group-hover/row:opacity-40"
           : "text-muted-foreground hover:text-primary hover:bg-accent",
         )}
        >
         <ChevronUp className="w-3.5 h-3.5" />
        </button>

        <button
         type="button"
         onClick={() => { onChange(f.id); setOpen(false); }}
         className="flex-1 min-w-0 text-left px-1 py-1 text-xs font-medium truncate"
        >
         <span className="text-muted-foreground tabular-nums mr-1">{i + 1}.</span>
         {f.name}
        </button>

        <button
         type="button"
         disabled={i === funnels.length - 1 || !onMove}
         onClick={(e) => { e.stopPropagation(); void onMove?.(f.id, 1); }}
         title={i === funnels.length - 1 ? "Já é o último da fila" : "Mover para baixo"}
         aria-label="Mover funil para baixo"
         className={cn(
          "h-6 w-6 shrink-0 inline-flex items-center justify-center rounded transition-opacity",
          "opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100",
          i === funnels.length - 1 || !onMove
           ? "text-muted-foreground/30 cursor-not-allowed group-hover/row:opacity-40"
           : "text-muted-foreground hover:text-primary hover:bg-accent",
         )}
        >
         <ChevronDown className="w-3.5 h-3.5" />
        </button>

        {onDelete && (() => {
         const leadsNoFunil = f.pending.length + f.stages.reduce((acc, s) => acc + s.leads.length, 0);
         const ultimo = funnels.length <= 1;
         const bloqueado = leadsNoFunil > 0 || ultimo;
         return (
          <button
           type="button"
           disabled={bloqueado}
           onClick={(e) => {
            e.stopPropagation();
            if (!window.confirm(`Excluir o funil "${f.name}"? Essa ação não pode ser desfeita.`)) return;
            void onDelete(f.id);
           }}
           title={
            ultimo
             ? "Você precisa ter pelo menos um funil"
             : leadsNoFunil > 0
              ? `Tem ${leadsNoFunil} lead(s) neste funil. Mova ou exclua os leads antes de apagar.`
              : "Excluir funil"
           }
           aria-label="Excluir funil"
           className={cn(
            "h-6 w-6 shrink-0 inline-flex items-center justify-center rounded transition-opacity",
            "opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100",
            bloqueado
             ? "text-muted-foreground/30 cursor-not-allowed group-hover/row:opacity-40"
             : "text-muted-foreground hover:text-destructive hover:bg-destructive/10",
           )}
          >
           <Trash2 className="w-3.5 h-3.5" />
          </button>
         );
        })()}
       </div>

      ))}
     </div>

     {onCreate && (
      <button
       type="button"
       onClick={() => { setOpen(false); onCreate(); }}
       className="mt-1 w-full inline-flex items-center gap-1.5 rounded-md border-t border-border px-2 py-1.5 text-xs font-medium text-primary hover:bg-accent"
      >
       <Plus className="w-3.5 h-3.5" /> Adicionar novo funil
      </button>
     )}
    </div>
   )}
  </div>
 );

 if (editable && current) {
  const commit = () => {
   const next = draft.trim();
   if (!next || next === current.name) { setDraft(current.name); return; }
   onRename?.(current.id, next);
  };
  return (
   <div className="flex items-center gap-1.5">
    {funnels.length > 1 && dropdown}
    <div className="relative">
     <PipelinePathIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-primary pointer-events-none" />
     <input
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
       if (e.key === "Enter") { e.currentTarget.blur(); }
       if (e.key === "Escape") { setDraft(current.name); e.currentTarget.blur(); }
      }}
      placeholder="Nome do funil"
      className="h-8 rounded-md border border-primary/40 bg-background pl-8 pr-2 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-primary"
     />
    </div>
    {createButton}
   </div>
  );
 }

 return (
  <div className="flex items-center gap-1.5">
   {dropdown}
   {createButton}
  </div>
 );
}
