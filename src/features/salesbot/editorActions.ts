import type {SalesBotBlock,SalesBotExecutionLog} from './types';

// A troca mantém conexões de entrada, inclusive as do início e das ramificações.
export function replaceStep(blocks:SalesBotBlock[],oldId:string,replacement:SalesBotBlock){
  const old=blocks.find(b=>b.id===oldId);
  if(!old||old.type==='trigger'||replacement.type==='trigger'||!replacement.id||blocks.some(b=>b.id===replacement.id))
    throw Error('Bloco inválido para substituição.');
  const swap=(id?:string|null)=>id===oldId?replacement.id:id;
  return blocks.map(block=>block.id===oldId?
    {...replacement,x:old.x,y:old.y,nextBlockId:null,falseNextBlockId:null,routes:{}}:
    {...block,nextBlockId:swap(block.nextBlockId),falseNextBlockId:swap(block.falseNextBlockId),
      routes:Object.fromEntries(Object.entries(block.routes??{}).map(([key,id])=>[key,swap(id)??null]))});
}

export function openSession(run:SalesBotExecutionLog,botId:string) {
  return run.botId===botId&&(run.status==='running'||(run.status==='paused'&&!!run.resumeAt));
}

export function stopOne(runs:SalesBotExecutionLog[],botId:string,executionId:string){
  const target=runs.find(r=>r.id===executionId&&openSession(r,botId));
  if(!target||!target.serverManaged)throw Error('Execução ausente ou controlada por outra sessão.');
  return runs.map(run=>run.id!==target.id?run:{
    ...run,status:'paused' as const,resumeAt:undefined,resumeMode:'retry_current' as const,
    waitReply:undefined,waitHours:undefined,resumeClaimToken:undefined,resumeClaimedUntil:undefined,
    action:'Execução interrompida pelo operador.'
  });
}
