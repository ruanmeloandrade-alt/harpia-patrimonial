import {MassBroadcastPanel} from './MassBroadcastPanel';
import {useAuth} from '../../core/auth/AuthProvider';
import type { ReactNode } from 'react';
import { Target, Users, Plus, Search, RefreshCw } from 'lucide-react';
import {AppLink} from '../../core/router/router';
import {Button} from '../../shared/crm/button';
import {Input} from '../../shared/crm/input';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '../../shared/crm/dialog';
import type {AudienceFacts} from './audienceFacts';
import {previewAudience,audienceIssue} from './audience';
import type { CrmState } from './domain';
import '../agenda/agenda.css';
import {useEffect, useState} from "react";
import {requireSupabase} from "../../core/supabase/client";
import {emptyFilters, type Filters} from "./audience";

type Item = {id:string; name:string; revision:number; filters:Filters & {description?:string}; archived:boolean};
const table=()=> (requireSupabase() as any).from("harpia_audiences");

function normalize(input:unknown): Filters {
 const filters={...emptyFilters};
 if(input && typeof input==='object') {
   for (const key of Object.keys(emptyFilters) as (keyof Filters)[]) {
     const v=(input as Record<string,unknown>)[key];
     if(typeof v==='string') filters[key]=v;
   }
 }
 return filters;
}
export function SavedAudiences({filters,apply,canManage,invalid,state,children,facts}:{facts:AudienceFacts;state:CrmState;children:ReactNode;filters:Filters;apply:(f:Filters)=>void;canManage:boolean;invalid:string}){
 const auth=useAuth();
 const [creatorOpen,setCreatorOpen]=useState(false),[audienceQuery,setAudienceQuery]=useState(''),[description,setDescription]=useState('');
 const [loading,setLoading]=useState(true);
 const [items,setItems]=useState<Item[]>([]);
 const [selected,setSelected]=useState<Item|null>(null);
 const [name,setName]=useState('');
 const [busy,setBusy]=useState(false);
 const [calculated,calculate]=useState<string|null>(null);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [reload,refresh]=useState(0);

 useEffect(()=>{
   let active=true;setLoading(true);
   void (async()=>{
     const {data,error}=await table().select("id,name,filters,revision,archived").order("updated_at",{ascending:false});
     if(!active)return;setLoading(false);
     if(error){setError("Não foi possível carregar os públicos.");return;}
     setItems(data);
   })();
   return ()=>{active=false};
 },[reload]);
 function select(row:Item|null) {
   calculate(null);
   setSelected(row);setDescription(row?.filters.description||"");setName(row?.name||"");setError("");setNotice("");
   apply(row?normalize(row.filters):{...emptyFilters});
 }
 async function save(mode:"save"|"archive"|"restore") {
   if(busy || !canManage || (!selected && mode!=="save") || (mode==='save'&&(!reviewed||name.trim().length<2)))return;
   setBusy(true);setNotice("");setError("");
   try {
     const values=mode==="save"?{name:name.trim(),filters:{...filters,description:description.trim()}}:{archived:mode==="archive"};
     const query=selected?table().update(values).eq("id",selected.id).eq("revision",selected.revision):table().insert(values);
     const {error,data}=await query.select("id,name,filters,revision,archived").maybeSingle();
     if(error||!data){
       setError(error?.code==="23505"?"Escolha outro nome. Já existe um público ativo com esse nome.":error?"Não foi possível salvar. Confira seu acesso.":"Outra pessoa alterou este público. Reabra a seleção para carregar a versão atual.");
     }else{
       select(data.archived?null:data);setCreatorOpen(false);
       setNotice(mode==="save"?"Público salvo. Os contatos são recalculados conforme os filtros.":mode==="restore"?"Público restaurado.":"Público arquivado.");
     }
   }catch{setError("Não foi possível confirmar o salvamento.")}finally{refresh(i=>i+1);setBusy(false);}
 }
 const audiences=items.filter(i=>!i.archived||canManage);
 const filteredAudiences=audiences.filter(i=>(i.name+' '+(i.filters.description||'')).toLocaleLowerCase().includes(audienceQuery.trim().toLocaleLowerCase()));
 const counts=new Map(audiences.map(i=>{
   const current=normalize(i.filters);
   return [i.id,audienceIssue(current,facts)?null:previewAudience(state,current,Date.now(),facts).length] as const;
 }));
 const totalLeads=audiences.reduce((n,i)=>n+(i.archived?0:counts.get(i.id)??0),0);
 const visible=invalid?[]:previewAudience(state,filters,Date.now(),facts);
 const signature=JSON.stringify([filters,visible.map(r=>[r.lead.id,r.status,r.lead.updatedAt])]);
 const reviewed=!invalid&&calculated===signature;
 const [prior,setPrior]=useState<Item|null>(null);
 function open(item:Item|null){setPrior(selected);select(item);setCreatorOpen(true)}
 function close(){select(prior);setCreatorOpen(false)}
 return <div className="hp-agenda">
          <div className="pega-audiences mx-auto w-full max-w-[1500px] px-3 py-4 sm:px-4 md:px-6 md:py-6 space-y-4">
            <header className="flex flex-col gap-4 border-b border-border pb-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <Target className="h-3.5 w-3.5" />
                  CRM · Públicos
                </div>
                <h1 className="mt-1 text-2xl font-semibold tracking-tight">Públicos</h1>
                <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                  Crie públicos e use os contatos selecionados nos disparos em massa.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button style={{backgroundColor:"#174c3a",color:"#fff"}} variant="outline" size="sm" asChild><AppLink href="/interno/clientes"><Users className="mr-1.5 h-4 w-4" />Clientes</AppLink></Button>
<Button variant="outline" size="sm" onClick={()=>{setError('');refresh(i=>i+1)}} disabled={loading}>
                  <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                  Atualizar
                </Button>
                <Button size="sm" disabled={!canManage||busy} onClick={() => open(null)}>
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Criar público
                </Button>
              </div>
            </header>
{!creatorOpen&&error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
            <div aria-label="Resumo de públicos" className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
              <span>Públicos <strong className="ml-1 tabular-nums">{audiences.length}</strong></span>
              <span>Contatos nos públicos <strong className="ml-1 tabular-nums">{totalLeads.toLocaleString("pt-BR")}</strong></span>
            </div>
            <section className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="flex flex-col gap-3 border-b border-border px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    <h2 className="text-sm font-semibold">Públicos criados</h2>
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {filteredAudiences.length === audiences.length
                      ? `${audiences.length} público${audiences.length === 1 ? "" : "s"}`
                      : `${filteredAudiences.length} de ${audiences.length} públicos`}
                  </p>
                </div>
                <div className="relative w-full sm:w-[280px]">
                  <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={audienceQuery}
                    onChange={(event) => setAudienceQuery(event.target.value)}
                    placeholder="Buscar público..."
                    className="h-8 pl-8 text-xs"
                  />
                </div>
              </div>
{loading?<p role="status" className="p-5 text-sm">Carregando públicos…</p>:filteredAudiences.length===0?<p className="p-5 text-sm">Nenhum público encontrado.</p>:filteredAudiences.map(i=><div key={i.id} className="flex flex-wrap items-center justify-between p-4 gap-2 border-b">
 <div className="min-w-0"><strong className="text-sm">{i.archived?'Arquivado · ':''}{i.name}</strong><p className="text-xs text-muted-foreground">{i.filters.description} · {counts.get(i.id)===null?'Dados pendentes':counts.get(i.id)+' contatos'}</p></div>
 <div className="flex flex-wrap gap-2">
 {!i.archived&&<Button size="sm" variant={selected?.id===i.id?'default':'outline'} onClick={()=>select(i)}>Selecionar</Button>}
 <Button size="sm" variant="outline" onClick={()=>{refresh(i=>i+1);select(i)}} title="Recalcular público" aria-label="Recalcular público"><RefreshCw/></Button>
 {canManage&&<Button size="sm" variant="outline" onClick={()=>open(i)}>{i.archived?'Restaurar':'Editar'}</Button>}
 </div></div>)}
 </section>
 {canManage&&auth.user&&auth.hasPermission('inbox.manage')&&<MassBroadcastPanel key={auth.user.id}
     audiences={audiences.filter(a=>!a.archived)} reload={reload}
     recipients={id=>{const item=audiences.find(a=>a.id===id&&!a.archived);return item?previewAudience(state,normalize(item.filters),Date.now(),facts).filter(r=>r.status==='Número único').map(r=>r.lead.id):[]}}/>}
 <Dialog open={creatorOpen} onOpenChange={o=>{if(!o&&!busy)close()}}>
      <DialogContent className="sm:max-w-5xl max-h-[92vh] overflow-hidden p-0 flex flex-col">
        <DialogHeader className="px-6 pt-5 pb-3 border-b border-border">
          <DialogTitle className="flex items-center gap-2">
            <Target className="w-4 h-4 text-primary" /> {selected?"Editar público":"Novo público"}
          </DialogTitle>
          <DialogDescription className="text-xs">
            Combine filtros dos seus leads. Todos são cumulativos (AND).
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto grid md:grid-cols-[1fr_360px]">
          <div className="p-5 space-y-4 border-r border-border">
<div className="space-y-3"><label className="text-xs">Nome</label><Input maxLength={120} value={name} onChange={e=>setName(e.target.value)} placeholder="Ex.: Não finalizados 30d"/>
 <label className="text-xs">Descrição</label><textarea className="control" value={description} onChange={e=>setDescription(e.target.value)} rows={2} placeholder="Opcional" maxLength={1200}/></div>
 <div className="hp-audience">{children}</div>
 </div>
 <aside className="p-5 space-y-3"><h3 className="text-sm font-semibold">Prévia do público</h3>
 {invalid?<p role="alert">{invalid}</p>:!reviewed?<p role="status" className="text-sm text-muted-foreground">Clique em Calcular para conferir os contatos antes de salvar.</p>:<><p>{visible.length} contatos</p><p>{visible.filter(v=>v.status==='Número único').length} números únicos</p>
 {visible.slice(0,10).map(r=><div key={r.lead.id} className="border-b py-2 text-xs">{r.lead.name}</div>)}</>}
 </aside></div>
 {error&&<p role="alert" className="px-6">{error}</p>}
 <div className="flex flex-wrap justify-end gap-2 px-6 py-3 border-t border-border">
 {!selected?.archived&&<Button type="button" variant="outline" disabled={busy||!!invalid} onClick={()=>calculate(signature)}>Calcular</Button>}
           {selected&&<Button variant="outline" disabled={busy} onClick={()=>void save(selected.archived?'restore':'archive')}>{selected.archived?'Restaurar público':'Arquivar público'}</Button>}
 <Button variant="outline" disabled={busy} onClick={close}>Cancelar</Button>
 {!selected?.archived&&<Button disabled={name.trim().length<2||busy||!reviewed} onClick={()=>void save("save")}>{selected?'Salvar alterações':'Criar público'}</Button>}</div>
 </DialogContent></Dialog>
 </div></div>;
}
