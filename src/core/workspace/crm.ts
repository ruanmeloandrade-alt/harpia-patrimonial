type Row = Record<string,any>;
const clean = (value: unknown): string => typeof value === 'string' ? value.trim() : '';

export function audienceIsGroup(lead: Row): boolean {
  return lead.source === 'whatsapp_group' || [lead.phone, lead.custom_data?.whatsapp_remote_jid, lead.custom_data?.group_jid]
    .some(value => clean(value).toLowerCase().endsWith('@g.us'));
}

export function audienceSilenceCutoff(days: unknown, now: number): number | null {
  if (days == null) return null;
  if (!Number.isInteger(days) || Number(days) < 1 || Number(days) > 365 || !Number.isFinite(now)) {
    throw new Error('Informe entre 1 e 365 dias sem mensagem.');
  }
  return now - Number(days) * 86400000;
}

export type AudienceLead = Record<string, any> & { id: string; name: string; phone: string | null; email: string | null };
const text = (v: unknown) => String(v ?? '').trim().toLocaleLowerCase('pt-BR');
export function audienceTags(value: unknown): string[] {
  return Array.isArray(value) ? value.map(v => typeof v === 'string' ? v : v && typeof v === 'object' ? v.name ?? v.label ?? '' : '').map(text).filter(Boolean) : [];
}
export function fieldDisplay(value: any): string {
  if (value == null) return '';
  if (typeof value === 'object' && !Array.isArray(value)) return String(value.display ?? (Array.isArray(value.raw) ? value.raw.join(', ') : value.raw ?? ''));
  return Array.isArray(value) ? value.join(', ') : String(value);
}
function dateBound(value: unknown, end = false): number | null {
  if (!value) return null;
  const raw = String(value); const n = Date.parse(raw);
  if (!Number.isFinite(n)) throw new Error('Data inválida no filtro do público.');
  return n + (end && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? 86399999 : 0);
}
export function audienceMatches(lead: AudienceLead, f: Record<string, any>, refs: { sourceProviders?: Map<string,string>; products?: Set<string>; tasks?: Map<string,any[]>; fields?: Map<string,Map<string,string>>; recentMessageIds?: Set<string> } = {}, now = Date.now()): boolean {
  if (lead.merged_into_id || ['archived','deleted','merged'].includes(lead.status)) return false;
  if ((f.status ?? 'active') !== 'any' && lead.status !== (f.status ?? 'active')) return false;
  for (const [key,column] of [['pipelineIds','pipeline_id'],['stageIds','stage_id'],['sourceIds','crm_source_id'],['responsibleIds','responsible_id'],['companyIds','company_id']]) if (f[key]?.length && !f[key].includes(lead[column])) return false;
  if (f.hasCompany !== undefined && Boolean(lead.company_id) !== f.hasCompany) return false;
  for (const [key,column] of [['hasEmail','email'],['hasPhone','phone']]) if (f[key] !== undefined && Boolean(text(lead[column])) !== f[key]) return false;
  const value = Number(lead.value ?? 0);
  if (typeof f.valueMin === 'number' && value < f.valueMin) return false;
  if (typeof f.valueMax === 'number' && value > f.valueMax) return false;
  const from = dateBound(f.createdFrom), to = dateBound(f.createdTo,true), created = Date.parse(lead.created_at);
  if (from !== null && (!Number.isFinite(created) || created < from)) return false;
  if (to !== null && (!Number.isFinite(created) || created > to)) return false;
  const updated = Date.parse(lead.updated_at);
  if (f.updatedWithinDays && (!Number.isFinite(updated) || updated < now - f.updatedWithinDays*86400000)) return false;
  const silenceCutoff = audienceSilenceCutoff(f.noMessageForDays, now);
  if (silenceCutoff !== null) {
    if (!refs.recentMessageIds) throw new Error('Histórico de mensagens não conferido para este público.');
    if (audienceIsGroup(lead) || !Number.isFinite(created) || created > silenceCutoff || refs.recentMessageIds.has(lead.id)) return false;
  }
  if (f.lastMessageFrom && f.lastMessageFrom !== 'any') {
    if (f.lastMessageFrom === 'none' ? Boolean(lead.last_message_from) : lead.last_message_from !== f.lastMessageFrom) return false;
  }
  if (f.conversationStatus && f.conversationStatus !== 'any' && lead.conversation_status !== f.conversationStatus) return false;
  if (text(f.search) && ![lead.name,lead.email,lead.phone].some(v=>text(v).includes(text(f.search)))) return false;
  const tags = new Set(audienceTags(lead.tags));
  if (f.tagsAny?.length && !f.tagsAny.some((t: string)=>tags.has(text(t)))) return false;
  if (f.tagsAll?.length && !f.tagsAll.every((t: string)=>tags.has(text(t)))) return false;
  if (f.tagsNone?.some((t: string)=>tags.has(text(t)))) return false;
  const cd = lead.custom_data ?? {};
  for (const [key,column] of [['utmSource','utm_source'],['utmMedium','utm_medium'],['utmCampaign','utm_campaign'],['lostReasonContains','lost_reason']]) if (text(f[key]) && !text(cd[column]).includes(text(f[key]))) return false;
  if (f.channelProviders?.length && !f.channelProviders.includes(refs.sourceProviders?.get(lead.crm_source_id))) return false;
  if (f.hasProducts !== undefined && Boolean(refs.products?.has(lead.id)) !== f.hasProducts) return false;
  if (f.taskState && f.taskState !== 'any') {
    const tasks = refs.tasks?.get(lead.id) ?? [];
    if (f.taskState === 'none' && tasks.length) return false;
    if (f.taskState === 'has_open' && !tasks.some(t=>t.status === 'pendente')) return false;
    if (f.taskState === 'has_completed' && !tasks.some(t=>t.status === 'concluida')) return false;
    if (f.taskState === 'has_overdue' && !tasks.some(t=>t.status === 'pendente' && Date.parse(t.end_at)<now)) return false;
  }
  return (f.customFields ?? []).every((rule: any)=>{
    const val = text(refs.fields?.get(lead.id)?.get(rule.fieldId));const target=text(rule.value);
    switch(rule.op) { case 'exists':return Boolean(val);case 'empty':return !val;case 'eq':return Boolean(val)&&val===target;case 'neq':return val!==target;case 'contains':return Boolean(val)&&val.includes(target);default:throw new Error('Operador de campo inválido.'); }
  });
}
export function contactBlocked(lead: Record<string,any>): boolean {
  return Boolean(lead.merged_into_id) || ['archived','deleted','merged'].includes(lead.status) || ['opt_out','do_not_contact','whatsapp_opt_out'].some(k=>[true,'true'].includes(lead.custom_data?.[k]));
}

/** Regras com texto literal, compartilhadas pelo executor e pelo simulador. */
export function matchPlainSalesbotRule(
  tipo: string,
  reference: string,
  value: string,
): boolean | undefined {
  const options = reference
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (tipo === "igual") return reference.length > 0 && value === reference;
  if (tipo === "igual-lista") return options.length > 0 && options.includes(value);
  if (tipo === "contem-lista") {
    const text = value.toLocaleLowerCase();
    return options.some((phrase) => text.includes(phrase.toLocaleLowerCase()));
  }
  if (tipo === "resposta-igual") {
    let end = value.length;
    while (end > 0 && ".! ".includes(value[end - 1])) end--;
    return (
      reference.length > 0 &&
      value.slice(0, end).toLocaleLowerCase() === reference.toLocaleLowerCase()
    );
  }
  return undefined;
}


export type DashboardRules = { venda_ganha_stage_id?: string | null; venda_ganha_pipeline_id?: string | null };
export type DashboardLead = { status?: string | null; pipeline_id?: string | null; stage_id?: string | null };
export function classifyDashboardLead(lead: DashboardLead, stageName?: string, rules: DashboardRules = {}): 'won' | 'lost' | 'open' {
  if (lead.status === 'lost') return 'lost';
  if (lead.status === 'won') return 'won';
  const stage = rules.venda_ganha_stage_id;
  const pipeline = rules.venda_ganha_pipeline_id;
  const name = (stageName ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const automatic = /perdid|cancel|lost|loss|descart/.test(name) ? 'lost'
    : /ganh|vendid|conclu|venda\s*realiz|won|success/.test(name) ? 'won' : 'open';
  if (stage || pipeline) {
    if ((!stage || lead.stage_id === stage) && (!pipeline || lead.pipeline_id === pipeline)) return 'won';
    return automatic === 'lost' ? 'lost' : 'open';
  }
  return automatic;
}
export async function refreshEnabledDashboardQueries(entries: Array<{ enabled: boolean; refetch: () => unknown }>) {
  return Promise.all(entries.filter((entry) => entry.enabled).map((entry) => entry.refetch()));
}

export type ConversationAutomation = { botActive: boolean; aiActive?: boolean };
export type ConversationIndicator = { kind: 'unread'|'unanswered'|'bot'|'ai'; color: string; label: string };
export function conversationIndicator(input: {lastMessageFrom?:string;unreadCount?:number;opened?:boolean;automation?:ConversationAutomation}):ConversationIndicator|null {
  if(input.automation?.aiActive)return {kind:'ai',color:'#ffffff',label:'IA ativa nesta conversa'};
  if(input.automation?.botActive)return {kind:'bot',color:'#000080',label:'SalesBot ativo nesta conversa'};
  if(input.lastMessageFrom!=='them')return null;
  if(!input.opened&&(input.unreadCount??0)>0)return {kind:'unread',color:'#f59e0b',label:'Mensagem ainda não lida'};
  return {kind:'unanswered',color:'#ef4444',label:'Conversa aberta, aguardando nossa resposta'};
}
