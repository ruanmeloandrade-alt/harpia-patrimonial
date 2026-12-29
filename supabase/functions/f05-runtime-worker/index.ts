import { type ReplyWait, inbound, findChat, nextReply, sendText, rotate, validationMatches, runAction, conditionData, pauseForHours } from '../_shared/salesbot-steps.ts';
import { salesBotNextBlock, salesBotConditionRoute } from '../_shared/salesbot-flow.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.116.0';

type Json = Record<string, unknown>;
type Result = { status: 'accepted' | 'rejected' | 'not_configured'; executionId?: string; reason?: string; data?: Json };
type Block = { id: string; type: string; label?: string; config?: Json; nextBlockId?: string | null; falseNextBlockId?: string | null; routes?: Record<string, string | null> };
type Bot = { id: string; name?: string; status: string; blocks?: Block[] };
type Agent = { id: string; name?: string; role?: string; instructions?: string; rules?: string; context?: string; status: string; providerProfileId?: string };
type Provider = { id: string; provider: 'openai' | 'openai_codex' | 'anthropic' | 'google_gemini' | 'custom'; model: string; baseUrl?: string; status: string; apiKeyConfigured?: boolean; secretRef?: string };
type Execution = { dispatchKey?:string; serverManaged?:boolean; waitReply?:ReplyWait; waitHours?:string; id: string; botId: string; leadId?: string; conversationId?: string; runtimeContext?: Json; startedAt: string; finishedAt?: string; status: 'running' | 'paused' | 'completed' | 'failed'; currentBlockId?: string; resumeMode?: 'retry_current' | 'next_block'; resumeAt?: string; error?: string; action?: string; aiAgentId?: string };

const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const BOT_KEY = 'harpia:f05:salesbots';
const EXEC_KEY = 'harpia:f05:salesbot-executions';
const AGENT_KEY = 'harpia:f05:ai-agents';
const PROVIDER_KEY = 'harpia:f05:ai-provider-profiles';
const respond = (body: Json, status = 200) => new Response(JSON.stringify(body), { status, headers });
const text = (value: unknown) => String(value ?? '').trim();
const nowIso = () => new Date().toISOString();
const id = (prefix: string) => `${prefix}_${crypto.randomUUID()}`;

function namedKey(name: string): string | undefined {
  const raw = Deno.env.get(name);
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as Record<string, string>;
    return parsed.default || Object.values(parsed)[0];
  } catch { return undefined; }
}

function getPath(source: Json, path: string): unknown {
  return path.split('.').filter(Boolean).reduce<unknown>((current, key) => {
    if (!current || typeof current !== 'object' || Array.isArray(current)) return undefined;
    return (current as Json)[key];
  }, source);
}

function evaluateCondition(expression: string, context: Json): boolean | null {
  const value = expression.trim();
  let match = value.match(/^exists\s+([\p{L}\p{N}_.-]+)$/iu) || value.match(/^([\p{L}\p{N}_.-]+)\s+exists$/iu);
  if (match) {
    const actual = getPath(context, match[1]);
    return actual !== undefined && actual !== null && actual !== '';
  }
  match = value.match(/^([\p{L}\p{N}_.-]+)\s*(contains|==|!=|>=|<=|=|>|<)\s*(.+)$/iu);
  if (!match) return null;
  const actual = getPath(context, match[1]);
  const operator = match[2].toLowerCase();
  let expected = match[3].trim();
  try { expected = String(JSON.parse(expected) ?? ''); } catch { expected = expected.replace(/^(['"])(.*)\1$/, '$2'); }
  if (operator === 'contains') return Array.isArray(actual) ? actual.map(String).includes(expected) : String(actual ?? '').toLocaleLowerCase('pt-BR').includes(expected.toLocaleLowerCase('pt-BR'));
  if (operator === '=' || operator === '==') return String(actual ?? '') === expected;
  if (operator === '!=') return String(actual ?? '') !== expected;
  const a = Number(actual); const b = Number(expected);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  if (operator === '>') return a > b;
  if (operator === '>=') return a >= b;
  if (operator === '<') return a < b;
  if (operator === '<=') return a <= b;
  return false;
}

function delayMs(duration: string): number | null {
  const match = duration.trim().match(/^(\d+)\s*(s|m|h|d|w)$/i);
  if (!match) return null;
  const amount = Number(match[1]);
  const factor: Record<string, number> = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000, w: 604_800_000 };
  const total = amount * factor[match[2].toLowerCase()];
  return Number.isSafeInteger(total) && total > 0 ? total : null;
}

function normalizeHostname(hostname: string) { return hostname.trim().toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, ''); }
function isIpv4(value: string) { const parts = value.split('.').map(Number); return parts.length === 4 && parts.every((part) => Number.isInteger(part) && part >= 0 && part <= 255); }
function isPrivateIpv4(value: string) {
  if (!isIpv4(value)) return false;
  const [a, b, c] = value.split('.').map(Number);
  return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0 && (c === 0 || c === 2)) || (a === 198 && (b === 18 || b === 19)) || (a === 198 && b === 51 && c === 100) || (a === 203 && b === 0 && c === 113) || a >= 224;
}
function isPrivateIpv6(value: string) {
  const address = normalizeHostname(value);
  if (!address.includes(':')) return false;
  if (address === '::' || address === '::1' || address.startsWith('fc') || address.startsWith('fd') || /^fe[89ab]/.test(address) || address.startsWith('ff') || address.startsWith('2001:db8:')) return true;
  const mapped = address.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
  return Boolean(mapped && isPrivateIpv4(mapped[1]));
}
async function safeUrl(raw: string) {
  const url = new URL(raw);
  if (url.protocol !== 'https:') throw new Error('Endpoint precisa usar HTTPS.');
  if (url.username || url.password) throw new Error('Credenciais embutidas na URL não são permitidas.');
  const host = normalizeHostname(url.hostname);
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || isPrivateIpv4(host) || isPrivateIpv6(host)) throw new Error('Endpoint privado/interno não é permitido.');
  if (!isIpv4(host) && !host.includes(':')) {
    const [a, aaaa] = await Promise.allSettled([Deno.resolveDns(host, 'A'), Deno.resolveDns(host, 'AAAA')]);
    const addresses = [...(a.status === 'fulfilled' ? a.value : []), ...(aaaa.status === 'fulfilled' ? aaaa.value : [])];
    if (!addresses.length || addresses.some((address) => isPrivateIpv4(address) || isPrivateIpv6(address))) throw new Error('Endpoint resolve para endereço não permitido.');
  }
  return url.toString();
}

function providerRequest(profile: Provider, apiKey: string, instructions: string, input: string) {
  const base = text(profile.baseUrl).replace(/\/$/, '');
  if (profile.provider === 'openai' || profile.provider === 'openai_codex') {
    const root = base || 'https://api.openai.com'; const url = root.endsWith('/responses') ? root : root.endsWith('/v1') ? `${root}/responses` : `${root}/v1/responses`;
    return { url, init: { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` }, body: JSON.stringify({ model: profile.model, instructions: instructions || undefined, input }), redirect: 'manual' as const, signal: AbortSignal.timeout(30000) } };
  }
  if (profile.provider === 'anthropic') {
    const root = base || 'https://api.anthropic.com'; const url = root.endsWith('/v1/messages') ? root : root.endsWith('/v1') ? `${root}/messages` : `${root}/v1/messages`;
    return { url, init: { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' }, body: JSON.stringify({ model: profile.model, max_tokens: 2048, system: instructions || undefined, messages: [{ role: 'user', content: input }] }), redirect: 'manual' as const, signal: AbortSignal.timeout(30000) } };
  }
  if (profile.provider === 'google_gemini') {
    const root = base || 'https://generativelanguage.googleapis.com'; const url = root.endsWith('/interactions') ? root : root.endsWith('/v1beta') ? `${root}/interactions` : `${root}/v1beta/interactions`;
    return { url, init: { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey }, body: JSON.stringify({ model: profile.model, input: instructions.trim() ? `${instructions.trim()}\n\n${input}` : input }), redirect: 'manual' as const, signal: AbortSignal.timeout(30000) } };
  }
  if (!base) throw new Error('Endpoint customizado não configurado.');
  return { url: base, init: { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` }, body: JSON.stringify({ model: profile.model, instructions, input }), redirect: 'manual' as const, signal: AbortSignal.timeout(30000) } };
}

function extractText(provider: Provider['provider'], raw: any): string {
  if (provider === 'openai' || provider === 'openai_codex') {
    if (typeof raw?.output_text === 'string') return raw.output_text;
    return (Array.isArray(raw?.output) ? raw.output.flatMap((item: any) => item?.content ?? []) : []).map((part: any) => part?.text).filter((v: unknown) => typeof v === 'string').join('\n');
  }
  if (provider === 'anthropic') return Array.isArray(raw?.content) ? raw.content.map((item: any) => item?.text).filter((v: unknown) => typeof v === 'string').join('\n') : '';
  if (provider === 'google_gemini') {
    if (typeof raw?.output_text === 'string') return raw.output_text;
    if (Array.isArray(raw?.outputs)) return raw.outputs.map((item: any) => item?.text ?? item?.content?.text).filter((v: unknown) => typeof v === 'string').join('\n');
    if (Array.isArray(raw?.steps)) return raw.steps.flatMap((step: any) => step?.content ?? []).map((item: any) => item?.text).filter((v: unknown) => typeof v === 'string').join('\n');
  }
  const custom = raw?.output_text ?? raw?.text ?? raw?.output ?? raw?.message?.content ?? '';
  return typeof custom === 'string' ? custom : '';
}

const SUPPORTED_BLOCK_TYPES = new Set([
  'trigger', 'condition', 'delay', 'message', 'ai_agent', 'move_stage', 'assign_owner',
  'create_task', 'update_field', 'tag', 'webhook', 'finish', 'chain_flow',
  'action', 'internal_comment', 'validation', 'distribution', 'reaction',
]);

const REQUIRED_CONFIG: Record<string, string[]> = {
  trigger: ['event'], action: ['actionType'], validation:['validationType'], internal_comment:['text'],
  condition: [],
  delay: [],
  message: ['message'],
  ai_agent: ['agentId'],
  move_stage: ['stageId'],
  assign_owner: ['userId'],
  create_task: ['title'],
  update_field: ['fieldId', 'fieldValue'],
  tag: ['operation', 'tagId'],
  webhook: ['url'],
  chain_flow: ['botId'],
};

function hasConfigValue(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  return true;
}

function validateRuntimeBot(bot: Bot): string[] {
  const issues: string[] = [];
  const blocks = Array.isArray(bot.blocks) ? bot.blocks : [];
  if (!blocks.length) issues.push('SalesBot ativo não possui blocos.');
  for (const block of blocks) {
    const blockType = text(block?.type);
    if (!text(block?.id)) issues.push('Existe bloco sem ID.');
    if (!blockType || !SUPPORTED_BLOCK_TYPES.has(blockType)) { issues.push(`Bloco não suportado: ${blockType || 'tipo vazio'}.`); continue; }
    const config = block.config ?? {};
    for (const key of REQUIRED_CONFIG[blockType] ?? []) if (!hasConfigValue(config[key])) issues.push(`${block.label ?? blockType}: configuração ${key} obrigatória.`);
    if (blockType === 'condition' && text(config.expression) && evaluateCondition(text(config.expression), {}) === null) issues.push(`${block.label ?? blockType}: condição inválida.`);
    if (blockType === 'delay' && (!config.pauseMode || config.pauseMode === 'timer') && text(config.duration) && delayMs(text(config.duration)) === null) issues.push(`${block.label ?? blockType}: duração inválida.`);
    if (blockType === 'tag') { const operation = text(config.operation).toLowerCase(); if (operation && operation !== 'add' && operation !== 'remove') issues.push(`${block.label ?? blockType}: operação de tag inválida.`); }
    if (blockType === 'webhook') { const method = (text(config.method) || 'POST').toUpperCase(); if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) issues.push(`${block.label ?? blockType}: método de webhook inválido.`); }
    if (blockType === 'chain_flow' && text(config.botId) === bot.id) issues.push(`${block.label ?? blockType}: o SalesBot não pode encadear a si mesmo.`);
  }
  return issues;
}

function findRuntimeChainCycle(startBotId: string, bots: Bot[]): string[] | null {
  const byId = new Map(bots.map((bot) => [bot.id, bot]));
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const path: string[] = [];

  const visit = (botId: string): string[] | null => {
    if (visiting.has(botId)) {
      const start = Math.max(0, path.indexOf(botId));
      return [...path.slice(start), botId];
    }
    if (visited.has(botId)) return null;
    const bot = byId.get(botId);
    if (!bot || bot.status !== 'active') return null;

    visiting.add(botId);
    path.push(botId);
    for (const block of bot.blocks ?? []) {
      if (block.type !== 'chain_flow') continue;
      const targetId = text(block.config?.botId);
      if (!targetId) continue;
      const cycle = visit(targetId);
      if (cycle) return cycle;
    }
    path.pop();
    visiting.delete(botId);
    visited.add(botId);
    return null;
  };

  return visit(startBotId);
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return respond({ status: 'rejected', reason: 'Método não permitido.' }, 405);
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || namedKey('SUPABASE_SECRET_KEYS');
  if (supabaseUrl !== 'https://desxomqvtjaymwwxivwq.supabase.co' || !serviceKey) return respond({ status: 'rejected', reason: 'Configuração interna incompleta.' }, 503);
  if (req.headers.get('Authorization') !== `Bearer ${serviceKey}`) return respond({ status: 'rejected', reason: 'Não autorizado.' }, 401);
  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const body = await req.json().catch(() => ({}));
  const action = text(body.action);
  const leadId = text(body.leadId) || undefined;
  const conversationId = text(body.conversationId) || undefined;
  const context = body.context && typeof body.context === 'object' && !Array.isArray(body.context) ? body.context as Json : {};

  const revisions = new Map<string,number>();
  async function loadList<T>(key: string): Promise<T[]> { const { data, error } = await db.from('f05_shared_storage').select('value,revision').eq('storage_key', key).maybeSingle(); if (error) throw error; revisions.set(key,Number(data?.revision)); return Array.isArray(data?.value) ? data.value as T[] : []; }
  async function saveList<T>(key: string, value: T[]) { const row={revision:revisions.get(key)}; if(!Number.isFinite(row.revision)) throw Error('Revisão da execução indisponível.'); const { data, error } = await db.from('f05_shared_storage').update({ value, revision: Number(row.revision) + 1, updated_at: nowIso(), updated_by: null }).eq('storage_key', key).eq('revision', row.revision).select('revision').maybeSingle(); if (error) throw error; if (!data) throw new Error('Conflito de concorrência ao persistir runtime F05.'); }

  async function currentLeadPlacement(runtimeLeadId: string | undefined, inputContext: Json): Promise<{ pipelineId?: string; stageId?: string }> {
    const fallback = {
      pipelineId: text(inputContext.pipelineId) || undefined,
      stageId: text(inputContext.stageId) || undefined,
    };
    if (!runtimeLeadId) return fallback;

    try {
      const { data, error } = await db.from('platform_module_state').select('state').eq('module', 'crm').maybeSingle();
      if (error) throw error;
      const state = data?.state && typeof data.state === 'object' ? data.state as Json : {};
      const leads = Array.isArray(state.leads) ? state.leads as Json[] : [];
      const lead = leads.find((item) => text(item.id) === runtimeLeadId);
      if (!lead) return fallback;
      return {
        pipelineId: text(lead.pipelineId) || fallback.pipelineId,
        stageId: text(lead.stageId) || fallback.stageId,
      };
    } catch {
      return fallback;
    }
  }

  async function emitRuntimeAutomationEvent(
    kind: 'salesbot_done' | 'salesbot_failed' | 'ai_done',
    resourceKey: 'botId' | 'agentId',
    resourceId: string,
    inputContext: Json,
    executionId?: string,
  ): Promise<void> {
    const runtimeLeadId = text(inputContext.leadId) || leadId;
    if (!runtimeLeadId) return;
    const placement = await currentLeadPlacement(runtimeLeadId, inputContext);
    const payload: Json = {
      kind,
      [resourceKey]: resourceId,
      ...(executionId ? { executionId } : {}),
      ...(placement.pipelineId ? { pipelineId: placement.pipelineId } : {}),
      ...(placement.stageId ? { stageId: placement.stageId } : {}),
    };
    const { error } = await db.from('automation_event_outbox').insert({
      event_type: 'custom.event',
      lead_id: runtimeLeadId,
      conversation_id: text(inputContext.conversationId) || conversationId || null,
      payload,
    });
    if (error) console.error('Falha ao publicar evento de conclusão F05', error.message);
  }

  async function invokeAgentCore(agentId: string, inputContext: Json): Promise<Result> {
    const [agents, providers] = await Promise.all([loadList<Agent>(AGENT_KEY), loadList<Provider>(PROVIDER_KEY)]);
    const agent = agents.find((item) => item.id === agentId);
    if (!agent) return { status: 'rejected', reason: 'Agente IA não encontrado.' };
    if (agent.status !== 'active' || !agent.providerProfileId) return { status: 'not_configured', reason: 'Agente IA não está pronto para execução.' };
    const profile = providers.find((item) => item.id === agent.providerProfileId);
    if (!profile || profile.status !== 'ready' || !profile.apiKeyConfigured || !profile.secretRef || !text(profile.model)) return { status: 'not_configured', reason: 'Perfil IA não está pronto.' };
    const { data: apiKey, error } = await db.rpc('admin_resolve_ai_credential', { p_profile_id: profile.id, p_secret_ref: profile.secretRef });
    if (error || !apiKey) return { status: 'not_configured', reason: 'Credencial segura do provedor IA não encontrada.' };
    const instructions = [agent.role ? `Função: ${agent.role}` : '', agent.instructions ?? '', agent.rules ? `Regras:\n${agent.rules}` : '', agent.context ? `Contexto-base:\n${agent.context}` : ''].filter(Boolean).join('\n\n');
    const request = providerRequest(profile, String(apiKey), instructions, JSON.stringify(inputContext));
    try { const url = await safeUrl(request.url); const response = await fetch(url, request.init); if (response.status >= 300 && response.status < 400) return { status: 'rejected', reason: 'Redirecionamento do provedor IA não permitido.' }; const raw = await response.json().catch(() => null); if (!response.ok) return { status: 'rejected', reason: `Provedor IA respondeu HTTP ${response.status}.` }; const output = extractText(profile.provider, raw).trim(); if (!output) return { status: 'rejected', reason: 'Provedor IA respondeu sem texto utilizável.' }; return { status: 'accepted', data: { output, provider: profile.provider, model: profile.model } }; } catch (error) { return { status: 'rejected', reason: error instanceof Error ? error.message : 'Falha no provedor IA.' }; }
  }

  async function runBotCore(botId: string, inputContext: Json, depth = 0): Promise<Result> {
    if (depth > 8) return { status: 'rejected', reason: 'Limite de encadeamento de SalesBots excedido.' };
    const bots = await loadList<Bot>(BOT_KEY);
    const bot = bots.find((item) => item.id === botId);
    if (!bot) return { status: 'rejected', reason: 'SalesBot não encontrado.' };
    if (bot.status !== 'active') return { status: 'rejected', reason: 'SalesBot precisa estar ativo.' };
    const validationIssues = validateRuntimeBot(bot);
    if (validationIssues.length > 0) return { status: 'rejected', reason: `SalesBot inválido: ${validationIssues.join(' ')}` };
    const cycle = findRuntimeChainCycle(botId, bots);
    if (cycle) return { status: 'rejected', reason: `Ciclo de encadeamento detectado: ${cycle.join(' -> ')}.` };

    let executions = await loadList<Execution>(EXEC_KEY);
    const dispatchKey=depth===0 ? text(body.dispatchKey) || undefined : undefined;
    if(dispatchKey){
      const prior=executions.find(e=>e.dispatchKey===dispatchKey);
      if(prior){
        const state={executionId:prior.id,data:{runtimeStatus:prior.status,replayed:true}};
        if(prior.botId!==botId||prior.leadId!==leadId||prior.conversationId!==conversationId)
          return {...state,status:'rejected',reason:'A origem do evento mudou. Revise a execução.'};
        if(prior.status==='completed'||(prior.status==='paused'&&prior.resumeAt))return {...state,status:'accepted'};
        return {...state,status:'rejected',reason:'Evento já reservado. Confira a execução antes de repetir.'};
      }
    }
    if(body.fromInbox===true && depth===0 && executions.some(e=>e.leadId===leadId && e.conversationId===conversationId && (e.status==='running'||(e.status==='paused'&&e.resumeAt))))return {status:'rejected',reason:'Já há uma execução ativa nesta conversa.'};
    const execution: Execution = { serverManaged:true, dispatchKey, id: id('execution'), botId, leadId, conversationId, runtimeContext: inputContext, startedAt: nowIso(), status: 'running' };
    executions = [execution, ...executions]; await saveList(EXEC_KEY, executions);
    const persist = async (patch: Partial<Execution>) => { executions = await loadList<Execution>(EXEC_KEY); const current = executions.find((item) => item.id === execution.id); if (!current) throw new Error('Execução desapareceu durante o processamento.'); if(current.status!=='running' && patch.status!=='running'){Object.assign(execution,current);return;} Object.assign(execution, current, patch); await saveList(EXEC_KEY, executions.map((item) => item.id === execution.id ? { ...current, ...patch } : item)); };
    try {
      const blocks = bot.blocks ?? [];
      let currentId: string | null = blocks.find((item) => item.type === 'trigger')?.id ?? blocks[0]?.id ?? null;
      let steps = 0;
      while (currentId) {
        if (++steps > 1000) throw new Error('Limite de execução do grafo excedido.');
        const block = blocks.find((item) => item.id === currentId);
        if (!block) throw new Error('Conexão aponta para bloco inexistente.');
        currentId = salesBotNextBlock(blocks, block);
        await persist({ currentBlockId: block.id, action: `Executando: ${block.label ?? block.type}` }); const config = block.config ?? {};
        if (execution.status !== 'running') return { status: 'accepted', executionId: execution.id, data: { runtimeStatus: execution.status } };
        if (block.type === 'trigger') continue;
        if (block.type === 'finish') { await persist({ status: 'completed', finishedAt: nowIso(), runtimeContext: undefined, resumeAt: undefined, resumeMode: undefined, action: 'Execução concluída.' }); return { status: 'accepted', executionId: execution.id, data: { runtimeStatus: 'completed' } }; }
        if(block.type==='distribution'){
          currentId=await rotate(db,bot.id,block);
          continue;
        }
        const pauseReply=async(w:ReplyWait):Promise<Result>=>{
          await persist({status:'paused',resumeMode:'next_block',resumeAt:nowIso(),waitReply:w,runtimeContext:inputContext,action:'Aguardando resposta do cliente.'});
          return {status:'accepted',executionId:execution.id,data:{runtimeStatus:'paused'}};
        };
        if(block.type==='validation'||(block.type==='delay'&&config.pauseMode==='customer_reply')){
          const response=inbound(inputContext);
          if(block.type==='validation'&&response){
            if(!validationMatches(text(config.validationType),response,{config}))currentId=block.falseNextBlockId??null;
            continue;
          }
          const chat=await findChat(db,leadId,conversationId);
          if(!chat)throw Error('Defina uma conversa individual para aguardar uma resposta.');
          return await pauseReply({kind:block.type==='validation'?'validation':'reply',blockId:block.id,chat:chat.id,since:nowIso(),choices:[]});
        }
        if(block.type==='delay'&&(config.pauseMode==='during_business'||config.pauseMode==='outside_business')){
          if(!await pauseForHours(db,config.pauseMode))continue;
          await persist({status:'paused',resumeMode:'next_block',resumeAt:nowIso(),waitHours:config.pauseMode,runtimeContext:inputContext,action:'Aguardando mudança do horário de atendimento.'});
          return {status:'accepted',executionId:execution.id,data:{runtimeStatus:'paused'}};
        }
        if (block.type === 'condition') {
          const result = salesBotConditionRoute(block, await conditionData(db,leadId,inputContext), evaluateCondition);
          currentId = result.matched ? (result.ruleId ? block.routes?.[result.ruleId] ?? currentId : currentId) : block.falseNextBlockId ?? null;
          continue;
        }
        if (block.type === 'delay') { if (text(config.pauseMode) && config.pauseMode !== 'timer') {
          await persist({ status: 'paused', resumeMode: 'retry_current', resumeAt: undefined, runtimeContext: inputContext, action: 'Aguardando o evento configurado na pausa.' });
          return { status: 'not_configured', executionId: execution.id, reason: 'Esta pausa requer evento de transporte confirmado.' };
        } const duration = delayMs(text(config.duration)); if (!duration) { await persist({ status: 'failed', finishedAt: nowIso(), error: 'Duração de espera inválida.', runtimeContext: undefined }); return { status: 'rejected', executionId: execution.id, reason: 'Duração de espera inválida.' }; } const resumeAt = new Date(Date.now() + duration).toISOString(); await persist({ status: 'paused', resumeMode: 'next_block', resumeAt, runtimeContext: inputContext, action: `Aguardando ${text(config.duration)}.` }); return { status: 'accepted', executionId: execution.id, data: { runtimeStatus: 'paused', resumeAt } }; }
        let result: Result;
        if(block.type==='message'){
          const dispatch=await sendText(db,execution.id,block,leadId,conversationId);
          if(dispatch.pending)return await pauseReply(dispatch.pending);
          result=dispatch.result;
        }else if (block.type === 'ai_agent') {
          const agentId = text(config.agentId);
          await persist({ aiAgentId: agentId });
          result = await invokeAgent(agentId, inputContext);
          if (result.status === 'accepted' && result.data) {
            const previousAi = inputContext.ai && typeof inputContext.ai === 'object' && !Array.isArray(inputContext.ai) ? inputContext.ai as Json : {};
            inputContext.ai = { ...previousAi, lastAgentId: agentId, lastOutput: result.data.output, lastResult: result.data };
            await persist({ runtimeContext: inputContext });
          }
        }
        else if (block.type === 'chain_flow') result = await runBot(text(config.botId), inputContext, depth + 1);
        else if (block.type === 'webhook'||(block.type==='action'&&config.actionType==='webhook')) { try { const method = (text(config.method) || 'POST').toUpperCase(); if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) result = { status: 'rejected', reason: 'Método de webhook não permitido.' }; else { const url = await safeUrl(text(config.url)); const response = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(inputContext), redirect: 'manual', signal: AbortSignal.timeout(15000) }); result = response.ok && !(response.status >= 300 && response.status < 400) ? { status: 'accepted', data: { httpStatus: response.status } } : { status: 'rejected', reason: `Webhook respondeu HTTP ${response.status}.` }; } } catch (error) { result = { status: 'rejected', reason: error instanceof Error ? error.message : 'Falha no webhook.' }; } }
        else result=await runAction(db,block,execution.id,leadId,conversationId);
        if (result.status !== 'accepted') { const paused = result.status === 'not_configured'; await persist({ status: paused ? 'paused' : 'failed', resumeMode: paused ? 'retry_current' : undefined, finishedAt: paused ? undefined : nowIso(), runtimeContext: paused ? inputContext : undefined, error: paused ? undefined : result.reason, action: result.reason }); return { ...result, executionId: execution.id }; }
      }
      await persist({ status: 'completed', finishedAt: nowIso(), runtimeContext: undefined, action: 'Execução concluída.' }); return { status: 'accepted', executionId: execution.id, data: { runtimeStatus: 'completed' } };
    } catch (error) { const reason = error instanceof Error ? error.message : 'Falha inesperada no runtime server-side.'; try { await persist({ status: 'failed', finishedAt: nowIso(), runtimeContext: undefined, error: reason, action: reason }); } catch {} return { status: 'rejected', executionId: execution.id, reason }; }
  }

  async function pauseSalesBotExecutions(runtimeLeadId: string | undefined): Promise<Result> {
    if (!runtimeLeadId) return { status: 'rejected', reason: 'Lead obrigatório para pausar SalesBots.' };
    const executions = await loadList<Execution>(EXEC_KEY);
    let affected = 0;
    const executionIds: string[] = [];
    const updated = executions.map((execution) => {
      if (execution.leadId !== runtimeLeadId || (conversationId && execution.conversationId!==conversationId)) return execution;
      if (execution.status !== 'running' && !(execution.status === 'paused' && execution.resumeAt)) return execution;
      affected += 1;
      executionIds.push(execution.id);
      return {
        ...execution,
        status: 'paused' as const,
        resumeMode: 'retry_current' as const,
        resumeAt: undefined, waitReply:undefined, waitHours:undefined,
      action: 'SalesBot pausado pela automação da pipeline.',
      };
    });
    if (affected > 0) await saveList(EXEC_KEY, updated);
    return { status: 'accepted', data: { affected, executionIds, leadId: runtimeLeadId } };
  }

  async function pauseAgentExecutions(runtimeLeadId: string | undefined, agentId?: string): Promise<Result> {
    if (!runtimeLeadId) return { status: 'rejected', reason: 'Lead obrigatório para pausar o Agente IA.' };
    const executions = await loadList<Execution>(EXEC_KEY);
    let affected = 0;
    const updated = executions.map((execution) => {
      if (execution.leadId !== runtimeLeadId) return execution;
      if (agentId && execution.aiAgentId !== agentId) return execution;
      if (execution.status !== 'running' && !(execution.status === 'paused' && execution.resumeAt)) return execution;
      affected += 1;
      return {
        ...execution,
        status: 'paused' as const,
        resumeMode: 'retry_current' as const,
        resumeAt: undefined,
        action: 'Agente IA pausado pela automação da pipeline.',
      };
    });
    if (affected > 0) await saveList(EXEC_KEY, updated);
    return { status: 'accepted', data: { affected, agentId: agentId || null, leadId: runtimeLeadId } };
  }

  async function invokeAgent(agentId: string, inputContext: Json): Promise<Result> {
    const result = await invokeAgentCore(agentId, inputContext);
    if (result.status === 'accepted') {
      await emitRuntimeAutomationEvent('ai_done', 'agentId', agentId, inputContext, result.executionId);
    }
    return result;
  }

  async function runBot(botId: string, inputContext: Json, depth = 0): Promise<Result> {
    const result = await runBotCore(botId, inputContext, depth);
    if(result.data?.replayed===true)return result;
    const runtimeStatus = String(result.data?.runtimeStatus ?? '');
    if (result.status === 'accepted' && runtimeStatus === 'completed') {
      await emitRuntimeAutomationEvent('salesbot_done', 'botId', botId, inputContext, result.executionId);
    } else if (result.status === 'rejected') {
      await emitRuntimeAutomationEvent('salesbot_failed', 'botId', botId, inputContext, result.executionId);
    }
    return result;
  }

  try {
    if (action === 'invoke_ai') {
      return respond(await invokeAgent(text(body.agentId), {
        ...context,
        ...(leadId ? { leadId } : {}),
        ...(conversationId ? { conversationId } : {}),
      }));
    }
    if (action === 'start_salesbot') {
      return respond(await runBot(text(body.botId), {
        ...context,
        ...(leadId ? { leadId } : {}),
        ...(conversationId ? { conversationId } : {}),
      }));
    }
    if (action === 'pause_salesbot') {
      return respond(await pauseSalesBotExecutions(leadId));
    }
    if (action === 'pause_ai') {
      return respond(await pauseAgentExecutions(leadId, text(body.agentId) || undefined));
    }
    return respond({ status: 'rejected', reason: 'Ação server-side F05 não suportada.' }, 400);
  } catch (error) {
    return respond({ status: 'rejected', reason: error instanceof Error ? error.message : 'Falha inesperada no runtime F05.' }, 500);
  }
});
