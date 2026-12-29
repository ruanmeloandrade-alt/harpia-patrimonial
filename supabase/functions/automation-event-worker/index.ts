import { createClient } from 'npm:@supabase/supabase-js@2.116.0';

type Json = Record<string, unknown>;
type ActionResult = { status: 'accepted' | 'rejected' | 'not_configured'; reason?: string; data?: Json; executionId?: string };
type AutomationAction = { id: string; type: string; config?: Json };
type AutomationDefinition = {
  id: string;
  name?: string;
  status: string;
  origin?: 'manual' | 'pipeline';
  pipeline?: {
    pipelineId?: string;
    event?: 'enter' | 'created_or_moved' | 'leave' | 'created' | 'time' | 'salesbot_done' | 'salesbot_failed' | 'ai_done' | 'tag_added' | 'field_changed' | 'assignee_changed' | 'hours_before_datetime' | 'daily_time' | 'specific_datetime' | 'inbound_webhook';
    stageId?: string;
    value?: string;
    action?: string;
    targetStageId?: string;
    resourceId?: string;
    actionConfig?: Json;
  };
  trigger?: { event?: string; conditions?: Array<{ field?: string; operator?: string; value?: unknown }> };
  actions?: AutomationAction[];
};
type OutboxEvent = {
  id: string;
  event_type: string;
  lead_id?: string | null;
  conversation_id?: string | null;
  payload?: Json | null;
  attempts?: number;
  created_at?: string;
};

const headers = { 'Content-Type': 'application/json' };
const AUTOMATIONS_KEY = 'harpia:f05:automations';
const CRM_ACTIONS = new Set(['create_task', 'move_stage', 'update_field', 'add_tag', 'remove_tag', 'assign_owner']);
const EXTENDED_CRM_ACTIONS = new Set(['duplicate_lead', 'complete_tasks', 'delete_tasks', 'replace_tags', 'update_lead_field', 'delete_lead', 'internal_message', 'generate_form', 'delete_files', 'link_product']);
const respond = (body: Json, status = 200) => new Response(JSON.stringify(body), { status, headers });

function namedKey(envName: string): string | undefined {
  const raw = Deno.env.get(envName);
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as Record<string, string>;
    return parsed.default || Object.values(parsed)[0];
  } catch {
    return undefined;
  }
}

function getPath(source: Json, path: string): unknown {
  return path.split('.').filter(Boolean).reduce<unknown>((current, key) => {
    if (!current || typeof current !== 'object' || Array.isArray(current)) return undefined;
    return (current as Json)[key];
  }, source);
}

// Shared local and edge evaluation. See scripts/stage-rules.test.mjs.
interface StageRule { field:string;operator:string;value:string }
interface StageWindow { days:number[];from:string;to:string }
type StageConfig=Record<string,unknown>;
const hhmm=/^([01]\d|2[0-3]):[0-5]\d$/;
const fields=/^lead\.(source|assigneeId|email|whatsapp|name|tagIds|customFields\.[a-zA-Z0-9_-]{1,128}|sourceMetadata\.value|sourceMetadata\.utm_(source|medium|campaign|content|term|referrer))$/;

function configuredConditions(c:StageConfig):StageRule[] {
 if(c.stageRules!==undefined){
  const list=JSON.parse(String(c.stageRules));
  if(!Array.isArray(list)||list.length>30)throw Error('Confira as condições do gatilho.');
  return list;
 }
 return c.conditionField?[{field:String(c.conditionField),operator:String(c.conditionOperator||'equals'),value:String(c.conditionValue??'')}]:[];
}
function configuredPeriods(c:StageConfig):StageWindow[] {
 if(c.stageWindows!==undefined){
  const list=JSON.parse(String(c.stageWindows));
  if(!Array.isArray(list)||!list.length||list.length>21)throw Error('Confira os períodos do gatilho.');
  return list;
 }
 return c.activeStart&&c.activeEnd?[{days:[0,1,2,3,4,5,6],from:String(c.activeStart),to:String(c.activeEnd)}]:[{days:[1,2,3,4,5],from:'09:00',to:'18:00'}];
}
function validStageRule(r:StageRule):boolean{
 return Boolean(r&&fields.test(r.field)&&typeof r.value==='string'&&
  (['empty','exists'].includes(r.operator)||
   (['gt','lt'].includes(r.operator)&&r.field==='lead.sourceMetadata.value'&&r.value.trim()&&Number.isFinite(Number(r.value)))||(['equals','not_equals','contains','not_contains'].includes(r.operator)&&r.value.trim())));
}
function validStageWindow(p:StageWindow):boolean{
 return Boolean(p&&Array.isArray(p.days)&&p.days.length&&p.days.every(d=>Number.isInteger(d)&&d>=0&&d<=6)&&hhmm.test(p.from)&&hhmm.test(p.to)&&p.from!==p.to);
}
function prepareStageFilters(c:Record<string,string>){
 const result={...c};
 if(c.stageRules!==undefined){
  const rules=configuredConditions(c);
  if(!rules.every(validStageRule))throw Error('Preencha ou remova cada condição incompleta.');
  if(!rules.length){delete result.stageRules;delete result.conditionField;delete result.conditionOperator;delete result.conditionValue}
 }
 if(c.activeMode==='custom'){
  const periods=configuredPeriods(c);
  if(!periods.every(validStageWindow))throw Error('Selecione os dias e horários de cada período.');
  result.stageWindows=JSON.stringify(periods);
 }
 if(result.stageRules!==undefined||result.stageWindows!==undefined||result.sourceId){
  const finalRules=configuredConditions(result);
  if(!finalRules.every(validStageRule))throw Error('Confira cada condição do gatilho.');
  result.stageRules=JSON.stringify(finalRules);
  // Older workers ignore unfamiliar keys. Block their single-condition path on rollback.
  result.conditionField='lead.__stageRulesV2';
  result.conditionOperator='equals';
  result.conditionValue='requires_v2';
 }
 return result;
}
function stageConditionsMatch(c:StageConfig,source:StageConfig):boolean{
 try{
  const rules=configuredConditions(c);
  return rules.every(rule=>{
   if(!validStageRule(rule))return false;
   let v:unknown=source;
   for(const name of rule.field.split('.')){
    if(v==null||typeof v!=='object'||!Object.prototype.hasOwnProperty.call(v,name)){v=undefined;break}
    v=(v as StageConfig)[name];
   }
   const blank=v===undefined||v===null||v===''||Array.isArray(v)&&!v.length;
   if(rule.operator==='empty')return blank;
   if(rule.operator==='exists')return !blank;
   if(blank)return false;
   const equal=Array.isArray(v)?v.map(String).includes(rule.value):String(v)===rule.value;
   const includes=Array.isArray(v)?equal:String(v).includes(rule.value);
   switch(rule.operator){
    case 'gt':return Number(v)>Number(rule.value);
    case 'lt':return Number(v)<Number(rule.value);
    case 'equals':return equal;
    case 'not_equals':return !equal;
    case 'contains':return includes;
    case 'not_contains':return !includes;
    default:return false;
   }
  });
 }catch{return false}
}
function stageWindowMatches(c:StageConfig,day:number,now:string):boolean{
 try{
  const list=configuredPeriods(c);
  return hhmm.test(now)&&list.every(validStageWindow)&&list.some(p=>p.from<p.to
   ?p.days.includes(day)&&now>=p.from&&now<=p.to
   :(p.days.includes(day)&&now>=p.from)||(p.days.includes((day+6)%7)&&now<=p.to));
 }catch{return false}
}
function stageLocalTime(c:StageConfig,timezone:string,date:Date):boolean{
 try{
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:timezone,weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date);
  const part=(field:string)=>parts.find(p=>p.type===field)?.value??'';
  const day=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(part('weekday'));
  return day>=0&&stageWindowMatches(c,day,part('hour')+':'+part('minute'));
 }catch{return false}
}

function isPipelineActiveNow(meta: NonNullable<AutomationDefinition['pipeline']>, preferences: Json): boolean {
  const config = meta.actionConfig ?? {};
  const mode = String(config.activeMode ?? 'always');
  if (mode === 'always') return true;
  if (mode !== 'business_hours' && mode !== 'custom') return false;

  const regional = preferences.regional && typeof preferences.regional === 'object'
    ? preferences.regional as Json
    : {};
  const crm = preferences.crm && typeof preferences.crm === 'object'
    ? preferences.crm as Json
    : {};
  const businessHours = crm.businessHours && typeof crm.businessHours === 'object'
    ? crm.businessHours as Json
    : {};
  const timeZone = String(regional.timezone ?? 'America/Sao_Paulo');

  if(mode==='custom' && config.stageWindows!==undefined)return stageLocalTime(config,timeZone,new Date());
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const weekday = String(parts.find((part) => part.type === 'weekday')?.value ?? '').toLowerCase();
  const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? 0);
  const minute = Number(parts.find((part) => part.type === 'minute')?.value ?? 0);
  if (mode === 'custom') {
    const start = String(config.activeStart ?? '');
    const end = String(config.activeEnd ?? '');
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(start) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(end)) return false;
    const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
    const first = minutes(start), last = minutes(end), now = hour * 60 + minute;
    return first <= last ? now >= first && now <= last : now >= first || now <= last;
  }
  const today = businessHours[weekday] && typeof businessHours[weekday] === 'object'
    ? businessHours[weekday] as Json
    : null;

  if (!today || today.enabled !== true) return false;
  const start = String(today.start ?? '');
  const end = String(today.end ?? '');
  const parse = (value: string) => {
    const match = value.match(/^(\d{2}):(\d{2})$/);
    if (!match) return null;
    return Number(match[1]) * 60 + Number(match[2]);
  };
  const startMinutes = parse(start);
  const endMinutes = parse(end);
  if (startMinutes === null || endMinutes === null) return false;
  const currentMinutes = hour * 60 + minute;
  return currentMinutes >= startMinutes && currentMinutes <= endMinutes;
}

function matchesPipeline(definition: AutomationDefinition, event: OutboxEvent, source: Json, preferences: Json): boolean {
  const meta = definition.pipeline;
  if (!meta || definition.status !== 'active') return false;
  const pipelineId = String(getPath(source, 'pipelineId') ?? '');
  const stageId = String(getPath(source, 'stageId') ?? '');
  const previousStageId = String(getPath(source, 'previousStageId') ?? '');
  const kind = String(getPath(source, 'kind') ?? getPath(source, 'sourceEventType') ?? '');
  const automationId = String(getPath(source, 'automationId') ?? '');
  const duration = String(getPath(source, 'duration') ?? getPath(source, 'threshold') ?? '');

  if (!isPipelineActiveNow(meta, preferences)) return false;

  if (meta.pipelineId && pipelineId !== meta.pipelineId) return false;

  const config = meta.actionConfig ?? {};
  const sourceId = String(config.sourceId ?? '').trim();
  if (sourceId) {
    const eventSource = String(getPath(source, 'lead.source') ?? getPath(source, 'source') ?? '').trim();
    if (eventSource !== sourceId) return false;
  }

  const conditionField = String(config.conditionField ?? '').trim();
  if(config.stageRules!==undefined){
    if(!stageConditionsMatch(config,source))return false;
  } else if (conditionField) {
    const actual = getPath(source, conditionField);
    const operator = String(config.conditionOperator ?? 'equals');
    const expected = String(config.conditionValue ?? '');
    if (operator === 'equals' && String(actual ?? '') !== expected) return false;
    if (operator === 'not_equals' && String(actual ?? '') === expected) return false;
    if (operator === 'contains' && !String(actual ?? '').includes(expected)) return false;
  }

  if (kind === 'apply_existing') return automationId === definition.id && (!meta.stageId || stageId === meta.stageId);
  if (meta.event === 'enter') return event.event_type === 'lead.stage_changed' && stageId === meta.stageId;
  if (meta.event === 'created_or_moved') {
    return (event.event_type === 'lead.created' || event.event_type === 'lead.stage_changed') && stageId === meta.stageId;
  }
  if (meta.event === 'leave') return event.event_type === 'lead.stage_changed' && previousStageId === meta.stageId;
  if (meta.event === 'created') return event.event_type === 'lead.created' && (!meta.stageId || stageId === meta.stageId);
  if (meta.event === 'time') {
    if (event.event_type !== 'lead.inactivity' || stageId !== meta.stageId) return false;
    if (automationId) return automationId === definition.id;
    if (duration) return duration === String(meta.value ?? '');
    return false;
  }
  if (meta.event === 'salesbot_done' || meta.event === 'salesbot_failed' || meta.event === 'ai_done') {
    if (event.event_type !== 'custom.event' || kind !== meta.event) return false;
    if (meta.stageId && stageId !== meta.stageId) return false;
    if (!meta.value) return true;
    const resourceId = meta.event.startsWith('salesbot_')
      ? String(getPath(source, 'botId') ?? '')
      : String(getPath(source, 'agentId') ?? '');
    return resourceId === meta.value;
  }
  if (meta.event === 'tag_added') {
    return event.event_type === 'lead.tag_added'
      && stageId === meta.stageId
      && (!meta.value || String(getPath(source, 'tagId') ?? '') === meta.value);
  }
  if (meta.event === 'field_changed') {
    return event.event_type === 'lead.field_changed'
      && stageId === meta.stageId
      && (!meta.value || String(getPath(source, 'fieldId') ?? '') === meta.value);
  }
  if (meta.event === 'assignee_changed') {
    return event.event_type === 'lead.assignee_changed' && stageId === meta.stageId;
  }
  if (meta.event === 'hours_before_datetime' || meta.event === 'daily_time' || meta.event === 'specific_datetime') {
    return event.event_type === 'custom.event'
      && kind === meta.event
      && stageId === meta.stageId
      && automationId === definition.id;
  }
  if (meta.event === 'inbound_webhook') {
    return event.event_type === 'custom.event'
      && kind === 'inbound_webhook'
      && (!meta.stageId || stageId === meta.stageId)
      && (!meta.value || String(getPath(source, 'token') ?? '') === meta.value);
  }
  return false;
}

function matches(definition: AutomationDefinition, event: OutboxEvent, preferences: Json): boolean {
  const payload = event.payload && typeof event.payload === 'object' ? event.payload : {};
  const source: Json = {
    ...payload,
    id: event.id,
    type: event.event_type,
    occurredAt: event.created_at,
    leadId: event.lead_id,
    conversationId: event.conversation_id,
    payload,
  };
  if (definition.origin === 'pipeline' && definition.pipeline) return matchesPipeline(definition, event, source, preferences);
  if (definition.status !== 'active' || definition.trigger?.event !== event.event_type) return false;

  return (definition.trigger?.conditions ?? []).every((condition) => {
    const actual = getPath(source, String(condition.field ?? ''));
    const operator = String(condition.operator ?? '');
    if (operator === 'exists') return actual !== undefined && actual !== null && actual !== '';
    const expected = String(condition.value ?? '');
    if (operator === 'equals') return String(actual ?? '') === expected;
    if (operator === 'not_equals') return String(actual ?? '') !== expected;
    if (operator === 'contains') {
      if (Array.isArray(actual)) return actual.map(String).includes(expected);
      return String(actual ?? '').includes(expected);
    }
    return false;
  });
}

function normalizeHostname(hostname: string) {
  return hostname.trim().toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
}

function isIpv4(value: string) {
  const parts = value.split('.').map(Number);
  return parts.length === 4 && parts.every((part) => Number.isInteger(part) && part >= 0 && part <= 255);
}

function isPrivateOrReservedIpv4(value: string) {
  if (!isIpv4(value)) return false;
  const [a, b, c] = value.split('.').map(Number);
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0 && c === 0) return true;
  if (a === 192 && b === 0 && c === 2) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 198 && b === 51 && c === 100) return true;
  if (a === 203 && b === 0 && c === 113) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateOrReservedIpv6(value: string) {
  const address = normalizeHostname(value);
  if (!address.includes(':')) return false;
  if (address === '::' || address === '::1') return true;
  if (address.startsWith('fc') || address.startsWith('fd')) return true;
  if (/^fe[89ab]/.test(address)) return true;
  if (address.startsWith('ff')) return true;
  if (address.startsWith('2001:db8:') || address === '2001:db8::') return true;
  const mapped = address.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (mapped) return isPrivateOrReservedIpv4(mapped[1]);
  return false;
}

function assertPublicAddress(address: string) {
  const normalized = normalizeHostname(address);
  if (isPrivateOrReservedIpv4(normalized) || isPrivateOrReservedIpv6(normalized)) {
    throw new Error('Webhook privado/interno não é permitido.');
  }
}

async function resolveAndValidateHostname(hostname: string) {
  const normalized = normalizeHostname(hostname);
  if (!normalized) throw new Error('Hostname inválido.');
  if (normalized === 'localhost' || normalized.endsWith('.localhost') || normalized.endsWith('.local')) {
    throw new Error('Host de webhook não permitido.');
  }
  if (isIpv4(normalized) || normalized.includes(':')) {
    assertPublicAddress(normalized);
    return;
  }

  const [ipv4Result, ipv6Result] = await Promise.allSettled([
    Deno.resolveDns(normalized, 'A'),
    Deno.resolveDns(normalized, 'AAAA'),
  ]);
  const addresses = [
    ...(ipv4Result.status === 'fulfilled' ? ipv4Result.value : []),
    ...(ipv6Result.status === 'fulfilled' ? ipv6Result.value : []),
  ];
  if (!addresses.length) throw new Error('Não foi possível resolver o endpoint do webhook.');
  addresses.forEach(assertPublicAddress);
}

async function safeWebhookUrl(raw: string) {
  const url = new URL(raw);
  if (url.protocol !== 'https:') throw new Error('Webhook precisa usar HTTPS.');
  if (url.username || url.password) throw new Error('Credenciais na URL do webhook não são permitidas.');
  await resolveAndValidateHostname(url.hostname);
  return url.toString();
}

async function executeWebhook(action: AutomationAction, event: OutboxEvent): Promise<ActionResult> {
  const config = action.config ?? {};
  const rawUrl = String(config.url ?? '').trim();
  const method = String(config.method ?? 'POST').trim().toUpperCase();
  if (!rawUrl) return { status: 'rejected', reason: 'Endpoint do webhook não informado.' };
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) return { status: 'rejected', reason: 'Método de webhook não permitido.' };
  try {
    const url = await safeWebhookUrl(rawUrl);
    const external = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'Harpia-Automation-Worker/1.0' },
      body: JSON.stringify({
        ...(event.payload ?? {}),
        eventId: event.id,
        eventType: event.event_type,
        leadId: event.lead_id,
        conversationId: event.conversation_id,
      }),
      signal: AbortSignal.timeout(15000),
      redirect: 'manual',
    });
    if (external.status >= 300 && external.status < 400) {
      return { status: 'rejected', reason: 'Redirecionamentos de webhook não são permitidos.' };
    }
    if (!external.ok) return { status: 'rejected', reason: `Webhook respondeu HTTP ${external.status}.` };
    return { status: 'accepted', data: { httpStatus: external.status } };
  } catch (error) {
    return { status: 'rejected', reason: error instanceof Error ? error.message : 'Falha ao executar webhook.' };
  }
}

function pipelineDurationMs(raw: string): number | null {
  const match = raw.trim().match(/^(\d+)\s*(m|min|h|d|dia|dias|hora|horas)$/i);
  if (!match) return null;
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const factor = unit === 'm' || unit === 'min'
    ? 60_000
    : unit === 'h' || unit === 'hora' || unit === 'horas'
      ? 3_600_000
      : 86_400_000;
  const total = amount * factor;
  return Number.isSafeInteger(total) && total > 0 ? total : null;
}

function zonedDateParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: read('hour'),
    minute: read('minute'),
  };
}

function localDateTimeToEpoch(raw: string, timeZone: string): number | null {
  const match = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!match) return null;
  const target = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
  };
  const targetUtc = Date.UTC(target.year, target.month - 1, target.day, target.hour, target.minute);
  let guess = targetUtc;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const actual = zonedDateParts(new Date(guess), timeZone);
    const actualUtc = Date.UTC(actual.year, actual.month - 1, actual.day, actual.hour, actual.minute);
    const delta = targetUtc - actualUtc;
    guess += delta;
    if (delta === 0) break;
  }
  return Number.isFinite(guess) ? guess : null;
}

async function enqueueDuePipelineTimeEvents(
  db: ReturnType<typeof createClient<any>>,
  automations: AutomationDefinition[],
): Promise<number> {
  const supported = new Set(['time', 'hours_before_datetime', 'daily_time', 'specific_datetime']);
  const definitions = automations.filter((definition) => (
    definition.status === 'active'
    && definition.origin === 'pipeline'
    && supported.has(String(definition.pipeline?.event ?? ''))
    && definition.pipeline?.pipelineId
    && definition.pipeline.stageId
  ));
  if (!definitions.length) return 0;

  const [{ data: crmRow, error: crmError }, { data: settingsRow }] = await Promise.all([
    db.from('platform_module_state').select('state').eq('module', 'crm').maybeSingle(),
    db.from('organization_settings').select('preferences').eq('id', 1).maybeSingle(),
  ]);
  if (crmError) throw crmError;

  const state = crmRow?.state && typeof crmRow.state === 'object' ? crmRow.state as Json : {};
  const leads = Array.isArray(state.leads) ? state.leads as Json[] : [];
  const history = Array.isArray(state.history) ? state.history as Json[] : [];
  const preferences = settingsRow?.preferences && typeof settingsRow.preferences === 'object'
    ? settingsRow.preferences as Json
    : {};
  const regional = preferences.regional && typeof preferences.regional === 'object'
    ? preferences.regional as Json
    : {};
  const timeZone = String(regional.timezone ?? 'America/Sao_Paulo');
  const nowDate = new Date();
  const now = nowDate.getTime();
  const localNow = zonedDateParts(nowDate, timeZone);
  const localDateKey = [
    String(localNow.year).padStart(4, '0'),
    String(localNow.month).padStart(2, '0'),
    String(localNow.day).padStart(2, '0'),
  ].join('-');
  const localTimeKey = [
    String(localNow.hour).padStart(2, '0'),
    String(localNow.minute).padStart(2, '0'),
  ].join(':');
  let enqueued = 0;

  const enqueue = async (
    definition: AutomationDefinition,
    leadId: string,
    kind: string,
    scheduledKey: string,
    extra: Json,
  ) => {
    const meta = definition.pipeline!;
    const payload = {
      ...extra,
      kind,
      automationId: definition.id,
      pipelineId: meta.pipelineId,
      stageId: meta.stageId,
      scheduledKey,
    };
    const { error } = await db.from('automation_event_outbox').insert({
      event_type: 'custom.event',
      lead_id: leadId,
      payload,
    });
    if (!error) {
      enqueued += 1;
      return;
    }
    if (error.code !== '23505') throw error;
  };

  for (const definition of definitions) {
    const meta = definition.pipeline!;
    const config = meta.actionConfig ?? {};

    for (const lead of leads) {
      if (String(lead.pipelineId ?? '') !== meta.pipelineId || String(lead.stageId ?? '') !== meta.stageId) continue;
      const leadId = String(lead.id ?? '').trim();
      if (!leadId) continue;

      if (meta.event === 'time') {
        const duration = pipelineDurationMs(String(meta.value ?? ''));
        if (!duration) continue;
        const stageHistory = history
          .filter((entry) => (
            String(entry.leadId ?? '') === leadId
            && String(entry.type ?? '') === 'stage_changed'
            && String((entry.metadata as Json | undefined)?.stageId ?? '') === meta.stageId
          ))
          .sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')));
        const stageSince = String(stageHistory[0]?.createdAt ?? lead.createdAt ?? lead.updatedAt ?? '').trim();
        const stageSinceMs = Date.parse(stageSince);
        if (!stageSince || !Number.isFinite(stageSinceMs) || now < stageSinceMs + duration) continue;

        const payload = {
          automationId: definition.id,
          pipelineId: meta.pipelineId,
          stageId: meta.stageId,
          duration: String(meta.value ?? ''),
          stageSince,
          dueAt: new Date(stageSinceMs + duration).toISOString(),
        };
        const { error } = await db.from('automation_event_outbox').insert({
          event_type: 'lead.inactivity',
          lead_id: leadId,
          payload,
        });
        if (!error) {
          enqueued += 1;
          continue;
        }
        if (error.code !== '23505') throw error;
        continue;
      }

      if (meta.event === 'daily_time') {
        const scheduleTime = String(config.scheduleTime ?? '').trim();
        if (!/^\d{2}:\d{2}$/.test(scheduleTime) || localTimeKey !== scheduleTime) continue;
        await enqueue(
          definition,
          leadId,
          'daily_time',
          'daily|' + localDateKey + '|' + scheduleTime,
          { scheduleTime, timeZone },
        );
        continue;
      }

      if (meta.event === 'specific_datetime') {
        const scheduleDateTime = String(config.scheduleDateTime ?? '').trim();
        const dueAt = localDateTimeToEpoch(scheduleDateTime, timeZone);
        if (!scheduleDateTime || dueAt === null || now < dueAt) continue;
        await enqueue(
          definition,
          leadId,
          'specific_datetime',
          'specific|' + scheduleDateTime,
          { scheduleDateTime, dueAt: new Date(dueAt).toISOString(), timeZone },
        );
        continue;
      }

      if (meta.event === 'hours_before_datetime') {
        const fieldId = String(config.scheduleFieldId ?? '').trim();
        const hours = Number(config.scheduleHours ?? 0);
        const customFields = lead.customFields && typeof lead.customFields === 'object'
          ? lead.customFields as Json
          : {};
        const fieldValue = String(customFields[fieldId] ?? '').trim();
        const targetAt = Date.parse(fieldValue);
        if (!fieldId || !(hours > 0) || !fieldValue || !Number.isFinite(targetAt)) continue;
        const dueAt = targetAt - hours * 3_600_000;
        if (now < dueAt) continue;
        await enqueue(
          definition,
          leadId,
          'hours_before_datetime',
          'before|' + fieldId + '|' + fieldValue + '|' + hours,
          { fieldId, fieldValue, hours, dueAt: new Date(dueAt).toISOString() },
        );
      }
    }
  }

  return enqueued;
}

async function callF05Runtime(
  supabaseUrl: string,
  serverKey: string,
  action: 'start_salesbot' | 'pause_salesbot' | 'invoke_ai' | 'pause_ai',
  payload: Json,
): Promise<ActionResult> {
  try {
    const runtimeResponse = await fetch(`${supabaseUrl}/functions/v1/f05-runtime-worker`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${serverKey}`,
      },
      body: JSON.stringify({ action, ...payload }),
      redirect: 'manual',
      signal: AbortSignal.timeout(45000),
    });

    if (runtimeResponse.status >= 300 && runtimeResponse.status < 400) {
      return { status: 'rejected', reason: 'Redirecionamento interno do runtime F05 não é permitido.' };
    }

    const result = await runtimeResponse.json().catch(() => null) as ActionResult | null;
    if (!result || !['accepted', 'rejected', 'not_configured'].includes(result.status)) {
      return { status: 'rejected', reason: `Runtime F05 respondeu payload inválido (HTTP ${runtimeResponse.status}).` };
    }
    if (!runtimeResponse.ok && result.status === 'accepted') {
      return { status: 'rejected', reason: `Runtime F05 respondeu HTTP ${runtimeResponse.status}.` };
    }
    return result;
  } catch (error) {
    return { status: 'rejected', reason: error instanceof Error ? error.message : 'Falha ao chamar runtime F05.' };
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return respond({ ok: false, message: 'Método não permitido.' }, 405);
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serverKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || namedKey('SUPABASE_SECRET_KEYS');
  if (!supabaseUrl || !serverKey) return respond({ ok: false, message: 'Configuração interna incompleta.' }, 503);

  const db = createClient(supabaseUrl, serverKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const serviceAuthorized = req.headers.get('Authorization') === `Bearer ${serverKey}`;
  let schedulerAuthorized = false;
  const schedulerToken = req.headers.get('x-f05-scheduler-token') ?? '';
  if (!serviceAuthorized && schedulerToken) {
    const { data: validToken, error: tokenError } = await db.rpc('admin_validate_f05_scheduler_token', { p_token: schedulerToken });
    schedulerAuthorized = !tokenError && validToken === true;
  }
  if (!serviceAuthorized && !schedulerAuthorized) return respond({ ok: false, message: 'Não autorizado.' }, 401);

  const [{ data: storageRow, error: storageError }, { data: settingsRow, error: settingsError }] = await Promise.all([
    db.from('f05_shared_storage').select('value').eq('storage_key', AUTOMATIONS_KEY).maybeSingle(),
    db.from('organization_settings').select('preferences').eq('id', 1).maybeSingle(),
  ]);
  if (storageError) return respond({ ok: false, message: storageError.message }, 500);
  if (settingsError) return respond({ ok: false, message: settingsError.message }, 500);
  const automations = Array.isArray(storageRow?.value) ? storageRow.value as AutomationDefinition[] : [];
  const preferences = settingsRow?.preferences && typeof settingsRow.preferences === 'object'
    ? settingsRow.preferences as Json
    : {};

  let timeEventsEnqueued = 0;
  try {
    timeEventsEnqueued = await enqueueDuePipelineTimeEvents(db, automations);
  } catch (error) {
    return respond({
      ok: false,
      message: error instanceof Error ? error.message : 'Falha ao avaliar gatilhos de tempo da pipeline.',
    }, 500);
  }

  let processed = 0;
  let failed = 0;
  let matched = 0;
  let truncated = false;
  const failures: Array<{ eventId: string; reason: string }> = [];

  for (let round = 0; round < 5; round += 1) {
    const { data: claimed, error: claimError } = await db.rpc('admin_claim_automation_events', { p_limit: 20 });
    if (claimError) return respond({ ok: false, message: claimError.message, processed, failed }, 500);
    const events = (claimed ?? []) as OutboxEvent[];
    if (!events.length) break;
    if (round === 4 && events.length === 20) truncated = true;

    for (const event of events) {
      let eventFailure = '';
      try {
        const { data: priorRuns, error: runReadError } = await db.from('automation_action_runs').select('automation_id,action_id,status').eq('event_id', event.id);
        if (runReadError) throw runReadError;
        const accepted = new Set((priorRuns ?? []).filter((row) => row.status === 'accepted').map((row) => `${row.automation_id}::${row.action_id}`));

        let stageEvent:OutboxEvent|undefined;
        for (const definition of automations) {
          const conf=definition.pipeline?.actionConfig;
          const needsLead=definition.status==='active' && definition.origin==='pipeline' && conf?.stageRules!==undefined &&
            (conf.stageRules!=='[]'||Boolean(conf.sourceId));
          if(needsLead&&!stageEvent&&event.lead_id) {
            const [lead,tags,values]=await Promise.all([
              db.from('crm_leads').select('id,source,source_metadata,name,assignee_id,email,whatsapp').eq('id',event.lead_id).maybeSingle(),
              db.from('crm_lead_tags').select('tag_id').eq('lead_id',event.lead_id),
              db.from('crm_lead_custom_field_values').select('field_id,value').eq('lead_id',event.lead_id),
            ]);
            if(lead.error||tags.error||values.error)throw Error('Falha ao consultar condições do lead.');
            if(!lead.data)continue;
            const l=lead.data;
            stageEvent={...event,payload:{...event.payload,lead:{
              id:l.id,source:l.source,name:l.name,email:l.email,whatsapp:l.whatsapp,
              assigneeId:l.assignee_id,sourceMetadata:l.source_metadata,
              tagIds:(tags.data??[]).map(t=>t.tag_id),
              customFields:Object.fromEntries((values.data??[]).map(v=>[v.field_id,v.value])),
            }}};
          }
          if(needsLead&&!stageEvent)continue;
          if (!matches(definition, needsLead&&stageEvent?stageEvent:event, preferences)) continue;
          matched += 1;
          for (const action of definition.actions ?? []) {
            const actionKey = `${definition.id}::${action.id}`;
            if (accepted.has(actionKey)) continue;
            let result: ActionResult;

            if (CRM_ACTIONS.has(action.type)) {
              if (!event.lead_id) result = { status: 'rejected', reason: 'Evento não possui lead para ação de CRM.' };
              else {
                const { data, error } = await db.rpc('admin_apply_crm_automation_action', {
                  p_lead_id: event.lead_id,
                  p_action_type: action.type,
                  p_config: action.config ?? {},
                });
                result = error ? { status: 'rejected', reason: error.message } : { status: 'accepted', data: data && typeof data === 'object' ? data as Json : {} };
              }
            } else if (EXTENDED_CRM_ACTIONS.has(action.type)) {
              if (!event.lead_id) result = { status: 'rejected', reason: 'Evento não possui lead para ação de CRM.' };
              else {
                const { data, error } = await db.rpc('admin_apply_crm_extended_automation_action', {
                  p_lead_id: event.lead_id,
                  p_action_type: action.type,
                  p_config: action.config ?? {},
                });
                result = error ? { status: 'rejected', reason: error.message } : { status: 'accepted', data: data && typeof data === 'object' ? data as Json : {} };
              }
            } else if (action.type === 'webhook') {
              result = await executeWebhook(action, event);
            } else if (action.type === 'start_salesbot') {
              const botId = String(action.config?.botId ?? '').trim();
              result = !botId
                ? { status: 'rejected', reason: 'SalesBot da automação não informado.' }
                : await callF05Runtime(supabaseUrl, serverKey, 'start_salesbot', {
                    botId,
                    dispatchKey: JSON.stringify([event.id,definition.id,action.id]),
                    leadId: event.lead_id,
                    conversationId: event.conversation_id,
                    context: event.payload ?? {},
                  });
            } else if (action.type === 'pause_salesbot') {
              result = !event.lead_id
                ? { status: 'rejected', reason: 'Evento não possui lead para pausar SalesBots.' }
                : await callF05Runtime(supabaseUrl, serverKey, 'pause_salesbot', {
                    leadId: event.lead_id,
                    conversationId: event.conversation_id,
                    context: event.payload ?? {},
                  });
            } else if (action.type === 'invoke_ai') {
              const agentId = String(action.config?.agentId ?? '').trim();
              result = !agentId
                ? { status: 'rejected', reason: 'Agente IA da automação não informado.' }
                : await callF05Runtime(supabaseUrl, serverKey, 'invoke_ai', {
                    agentId,
                    context: {
                      ...(event.payload ?? {}),
                      eventId: event.id,
                      eventType: event.event_type,
                      leadId: event.lead_id,
                      conversationId: event.conversation_id,
                    },
                  });
            } else if (action.type === 'pause_ai') {
              result = !event.lead_id
                ? { status: 'rejected', reason: 'Evento não possui lead para pausar IA.' }
                : await callF05Runtime(supabaseUrl, serverKey, 'pause_ai', {
                    agentId: String(action.config?.agentId ?? '').trim() || undefined,
                    leadId: event.lead_id,
                    conversationId: event.conversation_id,
                    context: event.payload ?? {},
                  });
            } else {
              result = { status: 'rejected', reason: `Ação ${action.type} não suportada pelo worker.` };
            }

            const { error: runWriteError } = await db.from('automation_action_runs').upsert({
              event_id: event.id,
              automation_id: definition.id,
              action_id: action.id,
              action_type: action.type,
              status: result.status,
              result,
              updated_at: new Date().toISOString(),
            }, { onConflict: 'event_id,automation_id,action_id' });
            if (runWriteError) throw runWriteError;

            if (result.status !== 'accepted') {
              eventFailure = result.reason || `Ação ${action.type} não aceita.`;
              break;
            }
            accepted.add(actionKey);
          }
          if (eventFailure) break;
        }
      } catch (error) {
        eventFailure = error instanceof Error ? error.message : 'Falha inesperada no worker.';
      }

      const { error: finishError } = await db.rpc('admin_finish_automation_event', {
        p_id: event.id,
        p_success: !eventFailure,
        p_error: eventFailure || null,
        p_retry_after_seconds: eventFailure ? 300 : 60,
      });
      if (finishError) eventFailure = eventFailure ? `${eventFailure}; ${finishError.message}` : finishError.message;

      if (eventFailure) {
        failed += 1;
        failures.push({ eventId: event.id, reason: eventFailure });
      } else {
        processed += 1;
      }
    }
  }

  return respond({ ok: failed === 0, processed, failed, matched, timeEventsEnqueued, truncated, failures: failures.slice(0, 10) }, failed ? 207 : 200);
});
