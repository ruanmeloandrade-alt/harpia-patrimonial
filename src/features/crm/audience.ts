import { audienceMatches as matches, fieldDisplay } from '../../core/workspace/crm';
import type { CrmState, Lead } from './domain';
import { manualContactPhone } from './manualContactPhone';

export const emptyFilters = {
  search: '',
  pipeline: '',
  stage: '',
  source: '',
  tag: '',
  owner: '',
  from: '',
  to: '',
  task: '',
  field: '',
  value: '',
  contact: '',
};
export type Filters = typeof emptyFilters;
const text = (v: unknown) =>
  String(v ?? '')
    .trim()
    .toLocaleLowerCase('pt-BR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
export function audienceMatches(lead: Lead, f: Filters, tasks: CrmState['tasks'], now: number) {
  const filters = {
    pipelineIds:f.pipeline?[f.pipeline]:[], stageIds:f.stage?[f.stage]:[],
    sourceIds:f.source?[f.source]:[], responsibleIds:f.owner?[f.owner]:[],
    tagsAll:f.tag?[f.tag]:[], hasPhone:f.contact==='phone'?true:undefined,
    hasEmail:f.contact==='email'?true:undefined,
    taskState:({none:'none',open:'has_open',done:'has_completed',overdue:'has_overdue'} as Record<string,string>)[f.task],
    createdFrom:f.from?f.from+'T00:00:00':undefined, createdTo:f.to?f.to+'T23:59:59.999':undefined,
    customFields:f.field?[{fieldId:f.field,op:f.value?'contains':'exists',value:text(f.value)}]:[]
  };
  if(text(f.search)&&![lead.name,lead.email,lead.whatsapp,lead.interest?.label].some(v=>text(v).includes(text(f.search))))return false;
  if([f.from,f.to].some(d=>d&&!Number.isFinite(Date.parse(d))))return false;
  return matches({
    id:lead.id,name:lead.name,phone:lead.whatsapp??null,email:lead.email??null,
    status:'active',pipeline_id:lead.pipelineId,stage_id:lead.stageId,crm_source_id:lead.source,
    responsible_id:lead.assigneeId,created_at:lead.createdAt,updated_at:lead.updatedAt,tags:lead.tagIds
  },filters,{
    tasks:new Map([[lead.id,tasks.map(t=>({end_at:t.dueAt,status:t.status==='done'?'concluida':t.status==='pending'?'pendente':t.status}))]]),
    fields:new Map([[lead.id,new Map(Object.entries(lead.customFields).map(([k,v])=>[k,text(fieldDisplay(v))]))]])
  },now);
}
export function previewAudience(state: CrmState, f: Filters, now = Date.now()) {
  const tasks = new Map<string, CrmState['tasks']>();
  for (const task of state.tasks) {
    const group = tasks.get(task.leadId) ?? [];
    group.push(task);
    tasks.set(task.leadId, group);
  }
  const phones = new Set<string>();
  return state.leads
    .filter((l) => audienceMatches(l, f, tasks.get(l.id) ?? [], now))
    .map((lead) => {
      let phone: string | null = null;
      try {
        phone = manualContactPhone(lead.whatsapp);
      } catch {
        /* inválido */
      }
      const status = !phone ? 'Sem número válido' : phones.has(phone) ? 'Número repetido' : 'Número único';
      if (phone) phones.add(phone);
      return { lead, status };
    });
}
