import {useMutation} from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { Search, MessageSquare, Send, CheckCheck, GitBranch, DollarSign, Tag, Clock3 } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "../../shared/crm/sheet";
import { Button } from "../../shared/crm/button";
import { Input } from "../../shared/crm/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../../shared/crm/tabs";
import { cn } from "../../shared/crm/utils";

import {usePlatformRuntime} from '../../app/PlatformRuntime';
import {useAuth} from '../../core/auth/AuthProvider';
import {AppLink} from '../../core/router/router';
import {classifyDashboardLead, fieldDisplay} from '../../core/workspace/crm';
import type {CrmState} from '../crm/domain';

type DrilldownLead = ReturnType<typeof indicatorLeads>[number];
const chatTime=(value:string)=>new Date(value).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"});
const chatDayLabel=(value:string)=>new Date(value).toLocaleDateString("pt-BR",{dateStyle:"long"});
export const leadIndicators=new Set(['leads','sales','conversionRate','proposals','negotiations','pipelineValue']);
export function indicatorLeads(state:CrmState, assignees:{id:string;name:string}[],key:string,range:{from?:string|null;to?:string|null}){
 const stamp=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
 const names=new Map(state.stages.map(s=>[s.id,s.name]));
 const tags=new Map(state.tags.map(t=>[t.id,t.name]));
 const owners=new Map(assignees.map(o=>[o.id,o.name]));
 const funnels=new Map(state.pipelines.map(p=>[p.id,p.name]));
 return state.leads.flatMap(lead=>{
   const day=stamp.format(new Date(lead.createdAt));
   if((range.from&&day<range.from)||(range.to&&day>range.to))return [];
   const stage_name=names.get(lead.stageId||"")||"";
   const status_key=classifyDashboardLead({pipeline_id:lead.pipelineId,stage_id:lead.stageId},stage_name);
   if(key==='sales'&&status_key!=='won')return [];
   if(key==='proposals'&&(status_key!=='open'||!/proposta/i.test(stage_name)))return [];
   if(key==='negotiations'&&(status_key!=='open'||!/negocia/i.test(stage_name)))return [];
   if(key==='pipelineValue'&&status_key!=='open')return [];
   const value=Number(lead.sourceMetadata?.value);
   const value_brl=Number.isFinite(value)&&value>=0?value:Number.NaN;
   const status_tags=[status_key==='won'?{label:"Ganho",tone:"success"}:status_key==='lost'?{label:"Perdido",tone:"danger"}:{label:"Aberto",tone:"info"}];
   return [{lead_id:lead.id,name:lead.name,phone:lead.whatsapp||"",email:lead.email||"",stage_name,
     crm_tags:lead.tagIds.map(t=>tags.get(t)).filter((v):v is string=>!!v),status_tags,status_key,
     funnel_name:funnels.get(lead.pipelineId||"")||"—",origin:lead.source||"Sem origem",value_brl,
     responsible:owners.get(lead.assigneeId||"")||"Sem responsável",created_at:lead.createdAt,updated_at:lead.updatedAt,
     custom_fields:state.customFieldDefinitions.filter(d=>d.active&&lead.customFields[d.id]!=null).map(d=>({key:d.name,value:fieldDisplay(lead.customFields[d.id])}))}];
 });
}

interface Props {
 open: boolean;
 onOpenChange: (open: boolean) => void;
 title: string;
 subtitle: string;
 leads: DrilldownLead[];
}

const TONE_STYLES: Record<string, string> = {
 info: "bg-info/10 text-info border-info/20",
 warn: "bg-warning/10 text-warning border-warning/20",
 danger: "bg-danger/10 text-danger border-danger/20",
 success: "bg-success/10 text-success border-success/20",
 neutral: "bg-muted text-muted-foreground border-border",
};

function harpiaSearchFold(v:unknown){return String(v??"").normalize("NFD").replace(/\p{M}+/gu,"").toLowerCase().trim().replace(/\s+/gu," ")}
export function DrilldownDrawer({ open, onOpenChange, title, subtitle, leads }: Props) {

 const [search,setSearch]=useState("");
 const [stage,setStage]=useState("");
 useEffect(()=>{setSearch("");setStage("");},[open,title,subtitle]);
 const index=useMemo(()=>leads.map(lead=>({
   lead,stage:lead.stage_name||"",
   fields:[lead.name,lead.phone,lead.stage_name,...(lead.crm_tags??[]),...(lead.status_tags??[]).map(t=>t.label)].map(harpiaSearchFold),
   phone:String(lead.phone??"").replace(/\D/g,"")
 })),[leads]);
 const stages=useMemo(()=>Array.from(new Set(index.map(row=>row.stage).filter(Boolean))).sort(),[index]);
 const visible=useMemo(()=>{
   const q=harpiaSearchFold(search);
   const digits=/^[+\d\s().-]+$/.test(q)?q.replace(/\D/g,""):"";
   return index.filter(row=>(!stage||stage===row.stage)&&(!q||row.fields.some(v=>v.includes(q))||(digits&&row.phone.includes(digits)))).map(row=>row.lead);
 },[index,search,stage]);
 const [listOpen, setListOpen] = useState(true);
 useEffect(() => { if (!open) setListOpen(true); }, [open]);
 const [selectedId, setSelectedId] = useState<string | null>(leads[0]?.lead_id?? null);
 const selected = leads.find((l) => l.lead_id === selectedId)?? leads[0];
 const runtime=usePlatformRuntime();
 const auth=useAuth();
 const canSend=auth.hasPermission('inbox.manage');
 const inbox=canSend||auth.hasPermission('inbox.view')?runtime.inboxService:null;
 const [version,bump]=useState(0);
 useEffect(()=>{
  if(!open)return;
  if(!selectedId||!leads.some(l=>l.lead_id===selectedId))setSelectedId(leads[0]?.lead_id??null);
  const refresh=()=>bump(n=>n+1);
  const timer=window.setInterval(refresh,15000);
  return ()=>clearInterval(timer);
 },[open,leads,selectedId]);
 const activities=useMemo(()=>{
   const items:Activity[]=(runtime.crmService?.snapshot().history||[]).filter(h=>h.leadId===selected?.lead_id)
    .map(h=>({id:h.id,type:h.type,text:h.description,occurredAt:h.createdAt}));
   const state=inbox?.snapshot();
   const ids=new Set(state?.conversations.filter(c=>c.leadId===selected?.lead_id&&c.channel==='whatsapp').map(c=>c.id));
   for(const m of state?.messages??[]){
     if(!ids.has(m.conversationId)||m.type==='internal_note'||!['sent','received'].includes(m.deliveryStatus))continue;
     items.push({id:m.id,type:m.direction==='inbound'?'message_in':'message_out',from:m.direction==='inbound'?'lead':'us',text:m.text||m.attachment?.name||m.type,occurredAt:m.createdAt});
   }
   return items.sort((a,b)=>Date.parse(a.occurredAt)-Date.parse(b.occurredAt));
 },[selected?.lead_id,version,inbox,runtime.crmService]);
 const sendMut=useMutation({
   mutationFn:async(text:string)=>{
    if(!canSend||!inbox||!selected)throw Error("Acesso ao Inbox necessário.");
    const threads=inbox.snapshot().conversations.filter(c=>c.leadId===selected.lead_id&&c.channel==='whatsapp');
    if(threads.length!==1)throw Error("Abra o Inbox para escolher o WhatsApp de origem deste contato.");
    await inbox.sendMessage({type:"text",conversationId:threads[0].id,text});
   },
   onSuccess:()=>bump(n=>n+1)
 });
 const selectedName=selected?.name??"Lead";
 const selectedPhone=selected?.phone||"Não informado";
 const selectedEmail=selected?.email||null;
 const selectedTags=selected?.crm_tags??[];
 const selectedCustomFields=selected?.custom_fields??[];
 return (
 <Sheet open={open} onOpenChange={onOpenChange}>
 <SheetContent
 side="right"
 data-hp-drilldown=""
 aria-describedby={undefined}
 style={{ height: "100dvh", maxHeight: "100dvh", overflow: "hidden" }}
 className="!max-w-none w-[min(1100px,100vw)] min-h-0 p-0 flex flex-row gap-0"
 >
 <SheetTitle className="sr-only">{title || subtitle || "Contatos"}</SheetTitle>
 {/* Lista de leads */}
 <div className={cn("w-full md:w-[290px] lg:w-[340px] min-h-0 shrink-0 border-r border-border flex-col bg-card overflow-hidden", listOpen || !selected ? "flex" : "hidden md:flex")}>
 <div className="pl-4 pr-12 md:pr-4 py-3 border-b border-border max-h-[35%] overflow-y-auto">
 <div className="flex items-center justify-between mb-2">
 <div>
 <div className="text-[10px] font-bold tracking-widest uppercase text-primary">
 {title}
 </div>
 <div className="text-base font-bold text-foreground">{subtitle}</div>
 </div>
 <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
 {visible.length} de {leads.length} leads
 </span>
 </div>
 <div className="text-[10px] text-muted-foreground tracking-wide uppercase">
 PROSPECÇÃO · {visible.length} de {leads.length} leads
 </div>
 </div>

 <div className="px-3 py-2 border-b border-border space-y-2">
 <div className="relative">
 <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
 <Input
 data-harpia-search="" aria-label="Buscar lead" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Buscar lead, telefone, etapa ou tag..."
 className="h-8 pl-8 text-sm"
 />
 </div>
 <select aria-label="Filtrar etapa" value={stage} onChange={event=>setStage(event.target.value)} className="w-full h-8 px-2 text-xs rounded-md border border-border bg-card text-foreground">
 <option value="">Todas as etapas</option>{stages.map(s=><option key={s} value={s}>{s}</option>)}
 </select>
 </div>

 <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-border">
 {!visible.length && <p role="status" className="p-3 text-sm">Nenhum lead encontrado</p>}{visible.map((lead) => (
 <button
 key={lead.lead_id}
 onClick={() => { setSelectedId(lead.lead_id); setListOpen(false); }}
 className={cn(
 "w-full text-left p-3 hover:bg-muted/50 transition-colors",
 selectedId === lead.lead_id && "bg-primary/5 border-l-2 border-l-primary"
 )}
 >
 <div className="flex items-start gap-3">
 <Avatar name={lead.name} />
 <div className="flex-1 min-w-0">
 <div className="flex items-baseline justify-between gap-2">
 <div className="font-semibold text-sm text-foreground truncate">
 {lead.name}
 </div>
 <div className="text-[11px] tabular-nums text-muted-foreground shrink-0">
 {formatMoney(lead.value_brl)}
 </div>
 </div>
 <div className="text-[11px] text-muted-foreground truncate">
 {lead.stage_name} / {lead.responsible}
 </div>
 <div className="flex flex-wrap gap-1 mt-1.5">
 {lead.status_tags.slice(0, 2).map((t, i) => (
 <span
 key={i}
 className={cn(
 "text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded border",
 TONE_STYLES[t.tone]
 )}
 >
 {t.label}
 </span>
 ))}
 </div>
 </div>
 </div>
 </button>
 ))}
 </div>
 </div>

 {/* Detalhe do lead */}
 {selected && (
 <div style={visible.includes(selected)?undefined:{display:"none"}} className={cn("flex-1 flex-col min-w-0 min-h-0 overflow-hidden", listOpen ? "hidden md:flex" : "flex")}>
 <div className="shrink-0 max-h-[34%] overflow-y-auto overscroll-contain">
 <div className="pl-3 md:pl-5 pr-12 py-3 border-b border-border flex items-start justify-between gap-2">
 <div className="min-w-0">
 <div className="flex items-center gap-3">
 <Avatar name={selectedName} large />
 <div className="min-w-0">
 <div className="text-base lg:text-xl font-bold text-foreground truncate">
 {selectedName}
 </div>
 <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-2 mt-0.5 [overflow-wrap:anywhere]">
 <span className="font-mono">{selectedPhone}</span>
 <span>·</span>
 <span>{selectedEmail?? "E-mail não informado"}</span>
 </div>
 <div className="flex flex-wrap gap-1.5 mt-2">
 {selected.status_tags.map((t, i) => (
 <span
 key={i}
 className={cn(
 "text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded border",
 TONE_STYLES[t.tone]
 )}
 >
 {t.label}
 </span>
 ))}
 </div>
 </div>
 </div>
 </div>
 <div className="flex items-center gap-2 shrink-0">
 <Button type="button" variant="outline" size="sm" className="h-8 px-2 md:hidden" onClick={() => setListOpen(true)}>Lista</Button>
 <Button asChild variant="outline" size="sm" className="h-8 px-2 lg:px-3">
 <AppLink href={"/inbox/leads/"+encodeURIComponent(selected.lead_id)}>
 <MessageSquare className="w-3.5 h-3.5" />
 <span className="sr-only lg:not-sr-only">Abrir Inbox</span>
 </AppLink>
 </Button>
 </div>
 </div>

 <div className="px-3 md:px-5 py-2 grid grid-cols-2 lg:grid-cols-4 gap-2 border-b border-border">
 <Metric label="Valor" value={formatMoney(selected.value_brl)} />
 <Metric label="Funil" value={selected.funnel_name} />
 <Metric label="Responsável" value={selected.responsible} />
 <Metric label="Origem" value={selected.origin} />
 </div>

 </div>
 <div className="flex-1 min-h-0 min-w-0 overflow-hidden px-2 md:px-5 pt-2 pb-[max(.5rem,env(safe-area-inset-bottom))]">
 <Tabs defaultValue="perfil" className="flex flex-col h-full min-h-0 overflow-hidden">
 <TabsList className="bg-transparent border-b border-border w-full shrink-0 justify-between lg:justify-start overflow-x-auto rounded-none h-auto p-0 gap-2 lg:gap-6">
 {["perfil", "funil", "financeiro", "whatsapp"].map((t) => (
 <TabsTrigger
 key={t}
 value={t}
 className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:text-primary rounded-none px-0 pb-2 text-xs md:text-sm capitalize"
 >
 {t === "perfil" && "Perfil & Dados"}
 {t === "funil" && "Funil"}
 {t === "financeiro" && "Financeiro"}
 {t === "whatsapp" && "WhatsApp"}
 </TabsTrigger>
 ))}
 </TabsList>

 <TabsContent value="perfil" className="mt-4 flex-1 min-h-0 overflow-y-auto overscroll-contain content-start [overflow-wrap:anywhere] data-[state=inactive]:hidden grid grid-cols-1 md:grid-cols-2 gap-4">
 <Panel title="Dados do contato">
 <Row label="ID" value={selected.lead_id} mono />
 <Row label="Telefone" value={selectedPhone} mono />
 <Row label="E-mail" value={selectedEmail?? "Não informado"} />
 <Row label="Campanha" value="CRM Vanessa Simoni" />
 <Row label="Criado em" value={fmtDate(selected.created_at)} />
 <Row label="Última atualização" value={fmtDateTime(selected.updated_at)} />
 </Panel>
 <Panel title="Tags e campos">
 {selectedTags.length > 0 && (
 <div className="flex flex-wrap gap-1.5 pb-2">
 {selectedTags.map((tag) => (
 <span key={tag} className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/10 px-2 py-1 text-[10px] font-semibold text-primary">
 <Tag className="h-3 w-3" /> {tag}
 </span>
 ))}
 </div>
 )}
 {selectedTags.length === 0? (
 <EmptyHint>Sem tags reais retornadas.</EmptyHint>
 ): null}
 {selectedCustomFields.map((field) => (
 <Row key={field.key} label={field.key} value={field.value} />
 ))}
 {selectedCustomFields.length === 0? (
 <EmptyHint>Sem campos personalizados reais retornados.</EmptyHint>
 ): null}
 </Panel>
 </TabsContent>

 <TabsContent value="funil" className="mt-4 flex-1 min-h-0 overflow-y-auto overscroll-contain content-start [overflow-wrap:anywhere] data-[state=inactive]:hidden">
 <FunnelPanel selected={selected} activities={activities} />
 </TabsContent>
 <TabsContent value="financeiro" className="mt-4 flex-1 min-h-0 overflow-y-auto overscroll-contain content-start [overflow-wrap:anywhere] data-[state=inactive]:hidden">
 <FinancialPanel selected={selected} />
 </TabsContent>
 <TabsContent value="whatsapp" className="mt-2 min-h-0 flex-1 overflow-hidden">
 {inbox?<MiniInbox
 key={selected.lead_id}
 leadName={selectedName}
 loading={false}
 activities={activities}
 sending={sendMut.isPending}
 sendError={sendMut.error}
 onSend={(text) => sendMut.mutate(text)}
 />:<p>Sem acesso ao Inbox.</p>}
 </TabsContent>
 </Tabs>
 </div>
 </div>
 )}
 </SheetContent>
 </Sheet>
 );
}

type Activity = {
 id: string;
 type: string;
 text: string | null;
 from?: "us" | "lead";
 occurredAt: string;
 error?: string | null;
};

function FunnelPanel({ selected, activities }: { selected: DrilldownLead; activities: Activity[] }) {
 const stageEvents = activities.filter((activity) => /stage|pipeline|funil|etapa/i.test(`${activity.type} ${activity.text?? ""}`));
 const timeline = stageEvents.length > 0
? stageEvents
: [{ id: "current", type: "stage_current", text: selected.stage_name, occurredAt: selected.updated_at }];
 return (
 <Panel title="Passagem pelo funil">
 <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pb-3">
 <Metric label="Funil" value={selected.funnel_name} />
 <Metric label="Etapa atual" value={selected.stage_name} />
 <Metric label="Status" value={selected.status_key === "won"? "Ganho": selected.status_key === "lost"? "Perdido": "Aberto"} />
 </div>
 <div className="space-y-3">
 {timeline.map((item, index) => (
 <div key={item.id} className="grid grid-cols-[24px_minmax(0,1fr)] gap-3">
 <div className="flex flex-col items-center">
 <span className="h-6 w-6 rounded-full bg-primary/10 text-primary flex items-center justify-center">
 <GitBranch className="h-3.5 w-3.5" />
 </span>
 {index < timeline.length - 1 && <span className="w-px flex-1 bg-border" />}
 </div>
 <div className="rounded-md border border-border bg-muted/20 px-3 py-2">
 <div className="text-sm font-semibold text-foreground">{item.text || selected.stage_name}</div>
 <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
 <Clock3 className="h-3 w-3" /> {fmtDateTime(item.occurredAt)}
 </div>
 </div>
 </div>
 ))}
 </div>
 </Panel>
 );
}

function FinancialPanel({ selected }: { selected: DrilldownLead }) {
 const won = selected.status_key === "won";
 return (
 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
 <Panel title="Ficha financeira">
 <Row label="Valor informado" value={formatMoney(selected.value_brl)} />
 <Row label="Valor ganho registrado" value={won? formatMoney(selected.value_brl): "Sem fechamento registrado"} />
 <Row label="Potencial em aberto" value={selected.status_key==="open" && selected.value_brl > 0? formatMoney(selected.value_brl): " - "} />
 <Row label="Origem do valor" value="CRM conectado" />
 </Panel>
 <Panel title="Resumo comercial">
 <div className="flex items-start gap-3 rounded-md border border-border bg-muted/20 p-3">
 <span className="h-9 w-9 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
 <DollarSign className="h-4 w-4" />
 </span>
 <div className="min-w-0">
 <div className="text-sm font-semibold text-foreground">{selected.stage_name}</div>
 <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
 Os valores exibidos usam apenas dados sincronizados do CRM. Histórico de compras e projeções aparecem aqui quando existirem registros financeiros vinculados ao lead.
 </p>
 </div>
 </div>
 </Panel>
 </div>
 );
}

function MiniInbox({
 leadName,
 loading,
 activities,
 sending,
 sendError,
 onSend,
}: {
 leadName: string;
 loading: boolean;
 activities: Activity[];
 sending: boolean;
 sendError: unknown;
 onSend: (text: string) => void;
}) {
 const [draft, setDraft] = useState("");
 const messages = useMemo(
 () => activities.filter((activity) => activity.type === "message_in" || activity.type === "message_out"),
 [activities],
 );
 const thread = useRef<HTMLDivElement>(null);
 const latest = messages.at(-1);
 const pinned = useRef(true);
 useEffect(() => {
   const el = thread.current;
   if (el && (pinned.current || latest?.type === "message_out")) el.scrollTop = el.scrollHeight;
 }, [latest?.id, latest?.type]);
 const grouped: { day: string; items: Activity[] }[] = [];
 for (const message of messages) {
 const day = chatDayLabel(message.occurredAt);
 const last = grouped[grouped.length - 1];
 if (!last || last.day!== day) grouped.push({ day, items: [message] });
 else last.items.push(message);
 }
 function submit() {
 const text = draft.trim();
 if (!text || sending) return;
 onSend(text);
 setDraft("");
 }
 return (
 <div data-chat-surface style={{ height: "100%", maxHeight: "100%", minHeight: 0 }} className="overflow-hidden rounded-lg border border-border bg-background flex flex-col">
 <div className="h-12 shrink-0 border-b border-border bg-card px-4 hidden [@media(min-height:660px)]:flex items-center justify-between gap-3">
 <div className="min-w-0">
 <div className="text-sm font-semibold text-foreground truncate">{leadName}</div>
 <div className="text-[11px] text-muted-foreground">Atendimento pelo Vanessa Simoni</div>
 </div>
 </div>

 <div data-chat-thread-bg ref={thread}
 onScroll={e => { const el=e.currentTarget; pinned.current = el.scrollHeight - el.clientHeight - el.scrollTop < 48; }}
 className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 space-y-3">
 {loading && <EmptyHint>Carregando conversas...</EmptyHint>}
 {!loading && messages.length === 0 && (
 <div className="h-full flex items-center justify-center text-center text-xs text-muted-foreground">
 Nenhuma conversa sincronizada para este lead ainda.
 </div>
 )}
 {grouped.map((group) => (
 <div key={group.day} className="space-y-2">
 <div className="flex justify-center">
 <span className="rounded-full bg-card px-2.5 py-1 text-[10px] text-muted-foreground border border-border/60">{group.day}</span>
 </div>
 {group.items.map((message) => (
 <MiniMessage key={message.id} activity={message} />
 ))}
 </div>
 ))}
 </div>

 {Boolean(sendError) && (
 <div className="max-h-[25%] overflow-y-auto [overflow-wrap:anywhere] border-t border-border bg-danger/10 px-4 py-2 text-[11px] text-foreground">
 Falha ao enviar: {sendError instanceof Error? sendError.message: "erro desconhecido"}
 </div>
 )}

 <div className="shrink-0 border-t border-border bg-card p-3 flex items-center gap-2">
 <Input
 value={draft}
 onChange={(event) => setDraft(event.target.value)}
 onKeyDown={(event) => {
 if (event.key === "Enter" &&!event.shiftKey) {
 event.preventDefault();
 submit();
 }
 }}
 placeholder={sending? "Enviando...": "Digite uma mensagem"}
 disabled={sending}
 className="h-10 rounded-full"
 />
 <Button aria-label="Enviar mensagem" size="icon" className="h-10 w-10 rounded-full shrink-0" onClick={submit} disabled={!draft.trim() || sending}>
 <Send className="h-4 w-4" />
 </Button>
 </div>
 </div>
 );
}

function MiniMessage({ activity }: { activity: Activity }) {
 const mine = activity.from === "us" || activity.type === "message_out";
 return (
 <div className={cn("flex", mine? "justify-end": "justify-start")}>
 <div
 className={cn("max-w-[78%] rounded-lg px-3 py-2 text-sm shadow-sm", mine? "rounded-br-sm": "rounded-bl-sm")}
 style={{
 backgroundColor: mine? "var(--chat-bubble-out)": "var(--chat-bubble-in)",
 color: "var(--chat-text)",
 }}
 >
 <div className="whitespace-pre-wrap break-words leading-snug">{activity.text || "Mensagem sem texto"}</div>
 <div className="mt-1 flex items-center justify-end gap-1 text-[10px]" style={{ color: "var(--chat-meta)" }}>
 {chatTime(activity.occurredAt)} {mine && <CheckCheck className="h-3 w-3" />}
 </div>
 </div>
 </div>
 );
}

function Avatar({ name, large }: { name: string; large?: boolean }) {
 const initial = name.trim().charAt(0).toUpperCase();
 return (
 <div
 className={cn(
 "rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0",
 large? "w-12 h-12 text-base": "w-8 h-8 text-xs"
 )}
 >
 {initial}
 </div>
 );
}

function Metric({ label, value }: { label: string; value: string }) {
 return (
 <div className="bg-muted/40 rounded-lg px-3 py-2 border border-border">
 <div className="text-[10px] font-bold tracking-widest uppercase text-muted-foreground">
 {label}
 </div>
 <div className="text-sm font-semibold text-foreground mt-0.5 truncate">{value}</div>
 </div>
 );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
 return (
 <div className="border border-border rounded-lg p-4">
 <div className="text-sm font-semibold text-foreground mb-3">{title}</div>
 <div className="space-y-2">{children}</div>
 </div>
 );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
 return (
 <div className="flex items-baseline justify-between text-xs gap-3 border-b border-border/50 pb-1.5 last:border-b-0">
 <span className="text-muted-foreground">{label}</span>
 <span className={cn("text-foreground font-medium text-right", mono && "font-mono tabular-nums")}>
 {value}
 </span>
 </div>
 );
}

function EmptyHint({ children }: { children: React.ReactNode }) {
 return (
 <div className="text-xs text-muted-foreground italic py-1">{children}</div>
 );
}

function formatMoney(value: number) {
 if(!Number.isFinite(value))return "Não informado";
 return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

function fmtDate(iso: string) {
 return new Date(iso).toLocaleDateString("pt-BR");
}
function fmtDateTime(iso: string) {
 const d = new Date(iso);
 return `${d.toLocaleDateString("pt-BR")}, ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;
}
