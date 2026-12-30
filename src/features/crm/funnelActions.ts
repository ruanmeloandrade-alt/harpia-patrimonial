import type {PipelineAutomationMeta} from '../automations/types';

// A cópia só entra em vigor ao salvar o formulário. Ela não herda execução retroativa.
export function duplicateTriggerDraft(source:PipelineAutomationMeta, newId=()=>globalThis.crypto.randomUUID()){
  const actionConfig={...source.actionConfig};
  delete actionConfig.applyExisting;
  return {...source,actionConfig,value:source.event==='inbound_webhook'?newId():source.value};
}

export function orderedPipelines<T extends {id:string}>(pipelines:readonly T[],saved:unknown):T[]{
  const byId=new Map(pipelines.map(p=>[p.id,p]));
  const result:T[]=[];
  if(Array.isArray(saved)) for(const id of saved){
    if(typeof id!=='string')continue;
    const found=byId.get(id);
    if(found){result.push(found);byId.delete(id);}
  }
  return result.concat([...byId.values()]);
}

export function movePipeline(ids:string[],id:string,step:-1|1){
  const index=ids.indexOf(id);
  const to=index+step;
  if(index<0||to<0||to>=ids.length)return ids;
  const next=[...ids];
  [next[index],next[to]]=[next[to],next[index]];
  return next;
}
