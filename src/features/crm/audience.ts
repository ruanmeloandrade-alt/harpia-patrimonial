import {moneyAmount} from '../dashboard/commercialInsights';
import {hasCompany,type AudienceFacts} from './audienceFacts';
import { audienceMatches as matches, classifyDashboardLead, fieldDisplay } from '../../core/workspace/crm';
import type { CrmState, Lead } from './domain';
import { manualContactPhone } from './manualContactPhone';

export const emptyFilters = {
  status:'', name:'', min:'', max:'', company:'',product:'',conversation:'',lastFrom:'',fieldOp:'',tagMode:'',tags:'',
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
export function audienceIssue(f:Filters,facts?:AudienceFacts){
 if((f.from&&f.to&&f.from>f.to)||[f.from,f.to].some(d=>d&&!Number.isFinite(Date.parse(d))))return 'Confira o intervalo de datas.';
 const min=moneyAmount(f.min),max=moneyAmount(f.max);
 if((f.min&&min===null)||(f.max&&max===null)||(min!==null&&max!==null&&min>max))return 'Confira os limites de valor.';
 if(f.field&&['eq','neq','contains'].includes(f.fieldOp)&&!text(f.value))return 'Informe o valor do campo personalizado.';
 if(f.product&&!facts?.products)return 'Os vínculos de produtos estão indisponíveis.';
 if((f.conversation||f.lastFrom)&&!facts?.threads)return 'O histórico da Inbox está indisponível para este filtro.';
 return '';
}
export function audienceMatches(lead: Lead, f: Filters, tasks: CrmState['tasks'], now: number, facts?:AudienceFacts,stageName?:string) {
  if(f.name&&!text(lead.name).includes(text(f.name)))return false;
  if(f.status&&classifyDashboardLead({pipeline_id:lead.pipelineId,stage_id:lead.stageId},stageName)!==f.status)return false;
  const value=moneyAmount(lead.sourceMetadata?.value);
  if((f.min||f.max)&&value===null)return false;
  const thread=facts?.threads?.get(lead.id);
  if((f.conversation||f.lastFrom)&&!facts?.threads)return false;
  if(f.conversation&&(thread?.status??'none')!==f.conversation)return false;
  if(f.lastFrom&&(thread?.from??'none')!==f.lastFrom)return false;
  if(f.company&&hasCompany(lead,facts?.companyFields??[])!==(f.company==='yes'))return false;
  if(f.product){
    if(!facts?.products)return false;
    const links=facts.products.get(lead.id)??[];
    if(f.product==='none'?links.length>0:f.product==='yes'?!links.length:!links.some(l=>l.relationship===f.product))return false;
  }
  const tags=[...new Set([f.tag,...(f.tags||'').split(',')].filter(Boolean))];
  if(f.contact==='either'&&!text(lead.email)&&!text(lead.whatsapp))return false;
  if(f.contact==='neither'&&(text(lead.email)||text(lead.whatsapp)))return false;
  if(f.contact==='both'&&(!text(lead.email)||!text(lead.whatsapp)))return false;
  const filters = {
    pipelineIds:f.pipeline?[f.pipeline]:[], stageIds:f.stage?[f.stage]:[],
    sourceIds:f.source?[f.source]:[], responsibleIds:f.owner?[f.owner]:[],
    tagsAll:f.tagMode==='any'||f.tagMode==='none'?[]:tags,
    tagsAny:f.tagMode==='any'?tags:[],tagsNone:f.tagMode==='none'?tags:[],
    valueMin:moneyAmount(f.min)??undefined,valueMax:moneyAmount(f.max)??undefined,
    hasPhone:f.contact==='phone'?true:undefined,
    hasEmail:f.contact==='email'?true:undefined,
    taskState:({none:'none',open:'has_open',done:'has_completed',overdue:'has_overdue'} as Record<string,string>)[f.task],
    createdFrom:f.from?f.from+'T00:00:00-03:00':undefined, createdTo:f.to?f.to+'T23:59:59.999-03:00':undefined,
    customFields:f.field?[{fieldId:f.field,op:['empty','exists','contains','eq','neq'].includes(f.fieldOp)?f.fieldOp:(f.value?'contains':'exists'),value:text(f.value)}]:[]
  };
  if(text(f.search)&&![lead.name,lead.email,lead.whatsapp,lead.interest?.label].some(v=>text(v).includes(text(f.search))))return false;
  if([f.from,f.to].some(d=>d&&!Number.isFinite(Date.parse(d))))return false;
  return matches({
    id:lead.id,name:lead.name,phone:lead.whatsapp??null,email:lead.email??null,
    value,status:'active',pipeline_id:lead.pipelineId,stage_id:lead.stageId,crm_source_id:lead.source,
    responsible_id:lead.assigneeId,created_at:lead.createdAt,updated_at:lead.updatedAt,tags:lead.tagIds
  },filters,{
    tasks:new Map([[lead.id,tasks.map(t=>({end_at:t.dueAt,status:t.status==='done'?'concluida':t.status==='pending'?'pendente':t.status}))]]),
    fields:new Map([[lead.id,new Map(Object.entries(lead.customFields).map(([k,v])=>[k,text(fieldDisplay(v))]))]])
  },now);
}
export function previewAudience(state: CrmState, f: Filters, now = Date.now(), facts?:AudienceFacts) {
  const names=new Map(state.stages.map(s=>[s.id,s.name]));
  const invalid=audienceIssue(f,facts);
  const tasks = new Map<string, CrmState['tasks']>();
  for (const task of state.tasks) {
    const group = tasks.get(task.leadId) ?? [];
    group.push(task);
    tasks.set(task.leadId, group);
  }
  const phones = new Set<string>();
  return state.leads
    .filter((l) => !invalid&&audienceMatches(l, f, tasks.get(l.id) ?? [], now,facts,names.get(l.stageId||"")))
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
