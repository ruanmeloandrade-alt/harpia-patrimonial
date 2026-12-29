// Filtros da Slim 6e500d0 (slim-audience.core) aplicados ao estado autorizado da Hárpia.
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
  if (
    (f.pipeline && lead.pipelineId !== f.pipeline) ||
    (f.stage && lead.stageId !== f.stage) ||
    (f.source && lead.source !== f.source) ||
    (f.owner && lead.assigneeId !== f.owner)
  )
    return false;
  if (f.tag && !lead.tagIds.includes(f.tag)) return false;
  if ((f.contact === 'email' && !text(lead.email)) || (f.contact === 'phone' && !text(lead.whatsapp)))
    return false;
  if (
    text(f.search) &&
    ![lead.name, lead.email, lead.whatsapp, lead.interest?.label].some((v) =>
      text(v).includes(text(f.search)),
    )
  )
    return false;
  if (f.field) {
    const value = lead.customFields[f.field];
    if (!text(value) || !text(value).includes(text(f.value))) return false;
  }
  const created = Date.parse(lead.createdAt);
  if ((f.from || f.to) && !Number.isFinite(created)) return false;
  if (f.from && created < Date.parse(f.from + 'T00:00:00')) return false;
  if (f.to && created > Date.parse(f.to + 'T23:59:59.999')) return false;
  if (f.task === 'none' && tasks.length) return false;
  if (f.task === 'open' && !tasks.some((t) => t.status === 'pending')) return false;
  if (f.task === 'done' && !tasks.some((t) => t.status === 'done')) return false;
  if (
    f.task === 'overdue' &&
    !tasks.some((t) => t.status === 'pending' && t.dueAt && Date.parse(t.dueAt) < now)
  )
    return false;
  return true;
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
