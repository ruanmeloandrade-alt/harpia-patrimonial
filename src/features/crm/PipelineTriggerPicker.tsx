import {useMemo} from 'react';
import {ListChecks, Bot, Megaphone, Users, ArrowRightLeft, Tags, UserCog, Pencil, Search, Plus} from 'lucide-react';
import {Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription} from '../../shared/crm/dialog';
import {Input} from '../../shared/crm/input';
import {pipelineActionCatalog, type PipelineActionCatalogItem} from '../automations/pipelineActionCatalog';

const icons={tarefa:ListChecks,ia:Bot,meta:Megaphone,user:UserCog,lead:Users,etapa:ArrowRightLeft,tags:Tags,campo:Pencil};
type TriggerCatalogItem={id:PipelineActionCatalogItem["id"];title:string;channel:keyof typeof icons;group:string;description:string};
const TRIGGER_CATALOG: TriggerCatalogItem[] = [
 { id: "create_task", title: "Criar tarefa", channel: "tarefa", group: "CRM", description: "Agenda uma tarefa para este lead no calendário." },
 { id: "complete_tasks", title: "Concluir tarefa", channel: "tarefa", group: "CRM", description: "Conclui tarefas pendentes deste lead." },
 { id: "salesbot", title: "SalesBot", channel: "ia", group: "IA & Bots", description: "Escolhe qual SalesBot enviar ao lead nesta etapa." },
 { id: "meta_ads", title: "Meta Ads", channel: "meta", group: "Integrações", description: "Captura e envia eventos pra Meta Ads (Conversions API)." },
 { id: "internal_message", title: "Enviar mensagem interna", channel: "user", group: "Comunicação", description: "Notifica um usuário do time (comentário interno)." },
 { id: "duplicate_lead", title: "Duplicar lead", channel: "lead", group: "CRM", description: "Cria uma cópia do lead (mesma etapa ou outra)." },
 { id: "move_stage", title: "Mudar etapa do lead", channel: "etapa", group: "CRM", description: "Move o lead pra outra etapa." },
 { id: "tags", title: "Tags", channel: "tags", group: "CRM", description: "Adiciona, remove ou substitui as tags do lead." },
 { id: "assign_owner", title: "Alterar usuário do lead", channel: "user", group: "CRM", description: "Reatribui o lead a outro vendedor." },
 { id: "update_field", title: "Alterar campo", channel: "campo", group: "CRM", description: "Atualiza um campo padrão ou personalizado." },
 { id: "delete_lead", title: "Excluir lead", channel: "lead", group: "CRM", description: "Remove o lead permanentemente ao entrar na etapa." },
 { id: "link_product", title: "Vincular produto", channel: "campo", group: "Dados", description: "Associa um produto do catálogo ao lead no CRM (interesse ou compra)." },
];

export function PipelineTriggerPicker({
 stageName, search:q, onSearch:setQ, onClose, onSelect
}: {
 stageName: string;
 search: string;
 onSearch: (value: string) => void;
 onClose: () => void;
 onSelect: (item: PipelineActionCatalogItem) => void;
}) {
 const onPick=(item:TriggerCatalogItem)=>{
  const action=pipelineActionCatalog.find(a=>a.id===item.id);
  if(action)onSelect({...action,label:item.title,description:item.description});
 };
 const groups=useMemo(()=>{
 const filtered=TRIGGER_CATALOG.filter(t=>t.title.toLowerCase().includes(q.toLowerCase()));
 const byGroup: Record<string, TriggerCatalogItem[]> = {};
 filtered.forEach((t) => {
 (byGroup[t.group]??= []).push(t);
 });
 return byGroup;
 }, [q]);


 return (
 <Dialog open onOpenChange={(o) =>!o && onClose()}>
 <DialogContent className="max-w-3xl">
 <DialogHeader>
 <DialogTitle className="text-base">
 Adicionar gatilho{stageName? ` · ${stageName}`: ""}
 </DialogTitle>
 <DialogDescription className="sr-only">Escolha uma ação para configurar na etapa.</DialogDescription>
 </DialogHeader>
 <div className="relative mb-3">
 <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
 <Input
 value={q}
 onChange={(e) => setQ(e.target.value)}
 placeholder="Busca e filtro"
 className="pl-9 h-9"
 autoFocus
 />
 </div>
 <div className="space-y-5 max-h-[60vh] overflow-y-auto pr-1">
 {Object.entries(groups).map(([group, items]) => (
 <section key={group}>
 <div className="text-[10px] font-semibold tracking-wider uppercase text-muted-foreground mb-2">
 {group}
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
 {items.map((item) => {
 const Icon = icons[item.channel];
 return (
 <button
 key={item.id}
  type="button"
  aria-label={`Adicionar gatilho ${item.title}`}
 onClick={() => onPick(item)}
 className="rounded-lg border border-border bg-card hover:bg-accent hover:border-primary/40 transition-all p-3 text-left group"
 >
 <div className="flex items-center gap-2 mb-1">
 <div className="w-7 h-7 rounded bg-primary/10 text-primary flex items-center justify-center">
 <Icon className="w-4 h-4" />
 </div>
 <div className="text-xs font-semibold flex items-center gap-1.5">

  {item.title}
 </div>

 </div>
 <div className="text-[11px] text-muted-foreground leading-tight">
 {item.description}
 </div>
 <div className="mt-2 text-[10px] font-semibold text-primary opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1">
 <Plus className="w-3 h-3" /> Adicionar
 </div>
 </button>
 );
 })}
 </div>
 </section>
 ))}
 {Object.keys(groups).length === 0 && (
 <div className="text-sm text-muted-foreground text-center py-8">
 Nenhum gatilho encontrado para "{q}".
 </div>
 )}
 </div>
 </DialogContent>
 </Dialog>
 );
}
