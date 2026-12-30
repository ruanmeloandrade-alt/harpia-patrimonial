import {classifyDashboardLead,fieldDisplay} from '../../core/workspace/crm';
import type {CrmState,Lead} from '../crm/domain';
export type SalesSettings={revenue:string;commissions:string;spend:string;tag:string;field:string;stagePipeline:string};
export const initialSalesSettings:SalesSettings={revenue:'',commissions:'',spend:'',tag:'',field:'',stagePipeline:''};
export function readSalesSettings(key:string):SalesSettings{
 const result={...initialSalesSettings};
 try{
   const saved=JSON.parse(localStorage.getItem(key)||'{}');
   for(const k of Object.keys(result) as (keyof SalesSettings)[])if(typeof saved?.[k]==='string')result[k]=saved[k];
 }catch{/* Preferências indisponíveis neste navegador. */}
 return result;
}
export function moneyAmount(v:unknown):number|null{
 if(typeof v==='number')return Number.isFinite(v)&&v>=0?v:null;
 if(typeof v!=='string')return null;
 const clean=v.trim().replace(/^R\$\s*/,'');
 const decimal=clean.includes(',')&&/^(?:\d+|\d{1,3}(?:\.\d{3})+),\d{1,2}$/.test(clean)
   ? clean.replaceAll('.','').replace(',','.') : clean;
 if(!/^\d+(?:\.\d+)?$/.test(decimal))return null;
 const value=Number(decimal);
 return Number.isFinite(value)?value:null;
}
function amount(lead:Lead,field:string,aliases:string[]){
 if(field==='lead:value')return moneyAmount(lead.sourceMetadata?.value);
 if(field)return moneyAmount(lead.customFields[field]);
 for(const k of aliases){
   const v=moneyAmount(lead.sourceMetadata?.[k]);if(v!==null)return v;
 }
 return null;
}
function completeSum(values:(number|null)[]){
 if(!values.length||values.some(x=>x===null))return null;
 return values.reduce<number>((sum,n)=>sum+Math.round((n??0)*100),0)/100;
}
const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
export function commercialInsights(state:CrmState,period:{from:string|null;to:string|null},settings:SalesSettings){
 const leads=state.leads.filter(l=>{
   const stamp=Date.parse(l.createdAt);
   if(!Number.isFinite(stamp))return false;
   const date=day.format(stamp);
   return (!period.from||date>=period.from)&&(!period.to||date<=period.to);
 });
 const names=new Map(state.stages.map(s=>[s.id,s.name]));
 const outcome=(l:Lead)=>classifyDashboardLead({pipeline_id:l.pipelineId,stage_id:l.stageId},names.get(l.stageId||''));
 const won=leads.filter(l=>outcome(l)==='won');
 const revenue=completeSum(won.map(l=>amount(l,settings.revenue,['revenue','receita'])));
 const commissions=completeSum(won.map(l=>amount(l,settings.commissions,['commission','commissions','comissao'])));
 const spend=completeSum(leads.map(l=>amount(l,settings.spend,['ad_spend','adSpend','custo_midia'])));
 const roas=spend!==null&&spend>0&&revenue!==null?revenue/spend:null;
 const scoped=leads.filter(l=>!settings.stagePipeline||l.pipelineId===settings.stagePipeline);
 const stageRows=state.stages.filter(s=>!settings.stagePipeline||s.pipelineId===settings.stagePipeline)
   .slice().sort((a,b)=>a.position-b.position).map(s=>({
     label:settings.stagePipeline||state.pipelines.length<=1?s.name:(state.pipelines.find(p=>p.id===s.pipelineId)?.name||'Funil')+' · '+s.name,
     ids:scoped.filter(l=>l.stageId===s.id).map(l=>l.id)
   }));
 const unassigned=scoped.filter(l=>!l.stageId||!names.has(l.stageId)).map(l=>l.id);
 if(unassigned.length)stageRows.unshift({label:'Sem etapa',ids:unassigned});
 const tags=state.tags.filter(t=>!settings.tag||settings.tag===t.id)
   .map(t=>({label:t.name,ids:leads.filter(l=>l.tagIds.includes(t.id)).map(l=>l.id)}));
 const custom=state.customFieldDefinitions.filter(d=>d.active&&(!settings.field||settings.field===d.id))
   .map(d=>({label:d.name,ids:leads.filter(l=>fieldDisplay(l.customFields[d.id]).trim()!=='').map(l=>l.id)}));
 const byLead=new Map(scoped.filter(l=>outcome(l)==='won').map(l=>[l.id,l]));
 const closes=new Map<string,number>();
 for(const h of state.history){
   const lead=byLead.get(h.leadId);
   if(!lead||h.type!=='stage_changed'||h.metadata?.stageId!==lead.stageId)continue;
   const ms=Date.parse(h.createdAt)-Date.parse(lead.createdAt);
   if(Number.isFinite(ms)&&ms>=0)closes.set(lead.id,Math.max(ms,closes.get(lead.id)??0));
 }
 const days=closes.size?[...closes.values()].reduce((a,b)=>a+b,0)/closes.size/86400000:null;
 return {revenue,commissions,spend,roas,won:won.length,count:leads.length,stageRows,tags,custom,days,
   scoped:scoped.length,closed:byLead.size,dated:closes.size};
}
