import type {SalesBotBlock} from './types';

export type OutputBranch='next'|'false'|`route:${string}`;

// A jump shares an existing step, including its downstream branches. Keep the
// graph acyclic and never replace an occupied output implicitly.
export function connectStep(
 blocks: readonly SalesBotBlock[], from:string, branch:OutputBranch, to:string
): Pick<Partial<SalesBotBlock>, 'nextBlockId'|'falseNextBlockId'|'routes'> {
 const graph=new Map(blocks.map(block=>[block.id,block]));
 const origin=graph.get(from), dest=graph.get(to);
 if(!origin||!dest||dest.type==='trigger'||origin.type==='finish'||graph.size!==blocks.length)
   throw new Error('Escolha um bloco de destino válido.');
 const path=branch.slice(6);
 const occupied=branch==='next'?origin.nextBlockId:branch==='false'?origin.falseNextBlockId:origin.routes?.[path];
 if(occupied)throw new Error('Desconecte a saída antes de escolher outro destino.');
 if(branch!=='next'&&branch!=='false'&&(!branch.startsWith('route:')||!path||Object.hasOwn(Object.prototype,path)))
   throw new Error('Saída inválida.');
 const seen=new Set<string>();
 const pending=[to];
 while(pending.length){
   const id=pending.pop()!;
   if(id===from)throw new Error('Esse caminho voltaria ao próprio bloco.');
   if(seen.has(id))continue;
   seen.add(id);
   const block=graph.get(id);
   if(!block)throw new Error('O caminho contém um bloco que já foi removido.');
   for(const next of [block.nextBlockId,block.falseNextBlockId,...Object.values(block.routes??{})]){
     if(next)pending.push(next);
   }
 }
 if(branch==='next')return {nextBlockId:to};
 if(branch==='false')return {falseNextBlockId:to};
 return {routes:{...origin.routes,[path]:to}};
}
