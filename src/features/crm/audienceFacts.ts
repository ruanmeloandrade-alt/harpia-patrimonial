import type {InboxState} from '../inbox/domain';
import type {CrmState,Lead} from './domain';
import {fieldDisplay} from '../../core/workspace/crm';

export type ProductLink={lead_id:string;catalog_item_id:string;relationship:string};
export type Flag={conversation_id:string;closed_at:string|null};
type Thread={status:'open'|'closed';from:'inbound'|'outbound'|'none';last:number};
export type AudienceFacts={products?:Map<string,ProductLink[]>;threads?:Map<string,Thread>;companyFields:string[]};
export function indexProducts(list:ProductLink[]){
 const rows=new Map<string,ProductLink[]>();
 for(const item of list){const links=rows.get(item.lead_id)??[];links.push(item);rows.set(item.lead_id,links);}
 return rows;
}
export function companyFields(state:CrmState){
 return state.customFieldDefinitions.filter(d=>d.active&&/^(empresa|razão social|razao social|company|cnpj)$/i.test(d.name.trim())).map(d=>d.id);
}
export function hasCompany(lead:Lead,ids:string[]){
 const data=lead.sourceMetadata;
 return [data?.company_id,data?.companyId,data?.empresa,data?.company,data?.cnpj,...ids.map(id=>lead.customFields[id])]
   .some(v=>v!==false&&v!=null&&fieldDisplay(v).trim()!=='');
}
export function threadFacts(inbox:InboxState,flags:Flag[]){
 const closed=new Map(flags.map(f=>[f.conversation_id,f.closed_at]));
 const latest=new Map<string,InboxState['messages'][number]>();
 for(const m of inbox.messages){
  if(m.type==='internal_note'||m.deliveryStatus==='failed'||m.deliveryStatus==='pending')continue;
  const prev=latest.get(m.conversationId);
  if(!prev||Date.parse(prev.createdAt)<Date.parse(m.createdAt))latest.set(m.conversationId,m);
 }
 const result=new Map<string,Thread>();
 for(const c of inbox.conversations){
  const last=latest.get(c.id);
  const time=last?Date.parse(last.createdAt):0;
  const stamp=closed.get(c.id);
  const thread:Thread={from:last?.direction??'none',status:stamp&&Date.parse(stamp)>=time?'closed':'open',last:time};
  if(!result.has(c.leadId)||(result.get(c.leadId)?.last??0)<time)result.set(c.leadId,thread);
 }
 return result;
}
