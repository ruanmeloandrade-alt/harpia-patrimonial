import { useState,type FormEvent } from 'react';
import { Dialog,DialogHeader,DialogTitle,DialogContent } from '../../shared/crm/dialog';
import { Input } from '../../shared/crm/input';
import { Button } from '../../shared/crm/button';
import type { PipelineStage } from './domain';
type Submit=(e:FormEvent<HTMLFormElement>)=>void;
export function NewPipelineDialog({setNewFunnelOpen,handleCreatePipeline}:{setNewFunnelOpen:(v:boolean)=>void;handleCreatePipeline:Submit}){
 const [newFunnelName,setNewFunnelName]=useState('');
 const [creatingFunnel,setBusy]=useState(false);
 const newFunnelOpen=true;
 return (<Dialog open={newFunnelOpen} onOpenChange={(o) => { if (!creatingFunnel) setNewFunnelOpen(o); }}>
   <DialogContent className="sm:max-w-md">
     <DialogHeader>
       <DialogTitle>Novo funil</DialogTitle>
     </DialogHeader>
     <form onSubmit={handleCreatePipeline} className="space-y-3">
       <div className="space-y-1.5">
         <label htmlFor="pipelineName" className="text-xs font-medium text-muted-foreground">Nome do funil</label>
         <Input
           autoFocus
           name="pipelineName" id="pipelineName" value={newFunnelName}
           onChange={(e) => setNewFunnelName(e.target.value)}
           placeholder="Ex.: Funil de Recuperação"
           maxLength={120}
         />
       </div>
       <p className="text-[11px] text-muted-foreground">
         O funil é criado com as etapas padrão. Você pode renomear, colorir e reordenar depois.
       </p>
       <div className="flex justify-end gap-2 pt-1">
         <button
           type="button"
           onClick={() => setNewFunnelOpen(false)}
           disabled={creatingFunnel}
           className="h-8 px-3 rounded-md border border-border text-xs hover:bg-accent transition-colors disabled:opacity-50"
         >
           Cancelar
         </button>
         <button
           type="submit" disabled={creatingFunnel || !newFunnelName.trim() }
           className="h-8 px-3 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
         >
           {creatingFunnel ? "Criando..." : "Criar funil"}
         </button>
       </div>
     </form></DialogContent>
 </Dialog>);
}
export function NewLeadDialog({stages,setNewLeadOpen,handleCreateLead,newLeadError}:{stages:PipelineStage[];setNewLeadOpen:(v:boolean)=>void;handleCreateLead:Submit;newLeadError:string}){
 const [newLeadForm,setNewLeadForm]=useState({name:'',phone:'',stageId:stages[0]?.id??'',value:''});
 const newLeadOpen=true;
 const [newLeadSaving,setBusy]=useState(false);
 return (<Dialog open={newLeadOpen} onOpenChange={(o) => { if (!newLeadSaving) setNewLeadOpen(o); }}>
   <DialogContent className="sm:max-w-md">
     <DialogHeader>
       <DialogTitle>Novo lead</DialogTitle>
     </DialogHeader>
     <form onSubmit={handleCreateLead} className="space-y-3">
       <div className="space-y-1.5">
         <label className="text-xs font-medium text-muted-foreground">Nome *</label>
         <Input
           name="name" aria-label="Nome" value={newLeadForm.name}
           onChange={(e) => setNewLeadForm((f) => ({ ...f, name: e.target.value }))}
           placeholder="Ex: Maria Silva"
           autoFocus
         />
       </div>
       <div className="space-y-1.5">
           <label className="text-xs font-medium text-muted-foreground">WhatsApp</label>
           <Input
             name="whatsapp" aria-label="WhatsApp" value={newLeadForm.phone}
             onChange={(e) => setNewLeadForm((f) => ({ ...f, phone: e.target.value }))}
             placeholder="(11) 90000-0000"
           />
         </div>
         <div className="grid grid-cols-2 gap-2"><div className="space-y-1.5">
           <label className="text-xs font-medium text-muted-foreground">Valor (R$)</label>
           <Input
             inputMode="decimal"
             name="value" aria-label="Valor (R$)" value={newLeadForm.value}
             onChange={(e) => setNewLeadForm((f) => ({ ...f, value: e.target.value }))}
             placeholder="0,00"
           />
         </div>
         <div className="space-y-1.5">
           <label className="text-xs font-medium text-muted-foreground">Etapa</label>
           <select
             name="stageId" aria-label="Etapa" value={newLeadForm.stageId}
             onChange={(e) => setNewLeadForm((f) => ({ ...f, stageId: e.target.value }))}
             className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
           >
             {(stages).map((s) => (
               <option key={s.id} value={s.id}>{s.name}</option>
             ))}
           </select>
         </div>
       </div>
       {newLeadError && <p className="text-xs text-destructive">{newLeadError}</p>}
       <div className="flex justify-end gap-2 pt-2">
         <Button variant="outline" size="sm" type="button" onClick={() => setNewLeadOpen(false)} disabled={newLeadSaving}>
           Cancelar
         </Button>
         <Button size="sm" type="submit" disabled={newLeadSaving}>
           {newLeadSaving ? "Criando…" : "Criar lead"}
         </Button>
       </div>
     </form></DialogContent>
 </Dialog>);
}
