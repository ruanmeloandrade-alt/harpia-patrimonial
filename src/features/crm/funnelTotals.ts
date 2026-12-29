import type {Lead,PipelineStage} from './domain';
import {classifyDashboardLead} from '../../core/workspace/crm';
export function funnelTotals(stages:ReadonlyArray<PipelineStage & {leads:Lead[]}>){
 let total=0,abertas=0,centavos=0;
 for(const stage of stages)for(const lead of stage.leads){
  total++;
  if(classifyDashboardLead({stage_id:stage.id,pipeline_id:lead.pipelineId},stage.name)!=='open')continue;
  abertas++;
  const value=Number(lead.sourceMetadata?.value);
  if(Number.isFinite(value))centavos+=Math.round(value*100);
 }
 return {total,abertas,valorAbertas:centavos/100};
}
export function openingStage(ids:string[],saved:string|null):string{
 return saved&&ids.includes(saved)?saved:'';
}
