import type {Lead,PipelineStage} from './domain';
import {classifyDashboardLead} from '../../core/workspace/crm';
export function unassignedLeads(leads:readonly Lead[],pipelineId:string,stages:readonly PipelineStage[]){
 const ids=new Set(stages.filter(s=>s.pipelineId===pipelineId).map(s=>s.id));
 return leads.filter(l=>l.pipelineId===pipelineId&&(!l.stageId||!ids.has(l.stageId)));
}

export function funnelTotals(stages:ReadonlyArray<PipelineStage & {leads:Lead[]}>,pending:readonly Lead[]=[]){
 let total=0,abertas=0,centavos=0;
 function count(lead:Lead,stage?:PipelineStage){
  total++;
  if(classifyDashboardLead({stage_id:stage?.id,pipeline_id:lead.pipelineId},stage?.name)!=='open')return;
  abertas++;
  const value=Number(lead.sourceMetadata?.value);
  if(Number.isFinite(value))centavos+=Math.round(value*100);
 }
 for(const stage of stages)for(const lead of stage.leads)count(lead,stage);
 for(const lead of pending)count(lead);
 return {total,abertas,valorAbertas:centavos/100};
}
export function openingStage(ids:string[],saved:string|null):string{
 return saved&&ids.includes(saved)?saved:'';
}
