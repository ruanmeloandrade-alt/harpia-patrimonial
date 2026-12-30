import type {CrmState} from './domain';
import type {Filters} from './audience';
import type {AudienceFacts} from './audienceFacts';
import {Button} from '../../shared/crm/button';

type Choice={id:string;name:string};
type Props={state:CrmState;owners:Choice[];filters:Filters;facts:AudienceFacts;canInbox:boolean;
 update:(key:keyof Filters,value:string)=>void;reset:()=>void;retry:()=>void};
export function AudienceFilters({state,owners,filters:f,update,reset,facts,canInbox,retry}:Props){
 const input=(label:string,key:keyof Filters,type='search')=><label>{label}
   <input type={type==='money'?'text':type} inputMode={type==='money'?'decimal':undefined} value={f[key]} onChange={e=>update(key,e.target.value)}/>
 </label>;
 function pick(label:string,key:keyof Filters,choices:Choice[]|[string,string][],all='Todos'){
   return <label>{label}<select value={f[key]} onChange={e=>update(key,e.target.value)}>
     <option value="">{all}</option>
     {choices.map(c=>Array.isArray(c)?<option key={c[0]} value={c[0]}>{c[1]}</option>:<option key={c.id} value={c.id}>{c.name}</option>)}
   </select></label>;
 }
 const tags=new Set([f.tag,...f.tags.split(',')].filter(Boolean));
 return <div className="hp-aud-filters">
   <fieldset>
     {pick('Status do lead','status',[['open','Em aberto'],['won','Ganho'],['lost','Perdido']])}
     {input('Nome contém','name')}
     {input('Criados de','from','date')}{input('Criados até','to','date')}
     {input('Valor mín. (R$)','min','money')}{input('Valor máx. (R$)','max','money')}
   </fieldset>
   <details open><summary>CRM · Funil, etapa, tags</summary><fieldset>
     {pick('Funil','pipeline',state.pipelines)}
     {pick('Etapa','stage',state.stages.filter(s=>!f.pipeline||s.pipelineId===f.pipeline))}
     {pick('Origem','source',[...new Set(state.leads.map(l=>l.source).filter((v):v is string=>!!v))].map(id=>({id,name:id})))}
     {pick('Responsável','owner',owners)}
     {pick('Tarefas','task',[['open','Pendentes'],['done','Concluídas'],['overdue','Atrasadas'],['none','Sem tarefas']])}
     {pick('Tags','tagMode',[['any','Qualquer selecionada'],['none','Nenhuma selecionada']],'Todas selecionadas')}
   </fieldset>
   <div className="flex flex-wrap gap-2">{!state.tags.length?<small>Sem tags cadastradas.</small>:state.tags.map(t=>
     <label key={t.id} className="flex gap-2 items-center text-sm"><input type="checkbox" checked={tags.has(t.id)} onChange={()=>{
       if(!tags.delete(t.id))tags.add(t.id);update('tags',[...tags].join(','));
     }}/>{t.name}</label>)}</div>
   </details>
   <details><summary>Campos personalizados</summary><fieldset>
     {pick('Campo','field',state.customFieldDefinitions.filter(d=>d.active))}
     {f.field&&pick('Condição','fieldOp',[['exists','Preenchido'],['empty','Vazio'],['eq','Igual a'],['neq','Diferente de'],['contains','Contém']],'Preenchido ou contém')}
     {f.field&&!['empty','exists'].includes(f.fieldOp)&&input('Valor do campo','value')}
   </fieldset></details>
   <details><summary>Empresa &amp; Produto</summary><fieldset>
     {pick('Empresa','company',[['yes','Com empresa'],['no','Sem empresa']])}
     {pick('Produto vinculado','product',[['yes','Com produto'],['none','Sem produto'],['interest','Interesse'],['quoted','Orçamento'],['purchased','Comprado']])}
   </fieldset>{!facts.products&&<button type="button" onClick={retry}>Recarregar vínculos</button>}</details>
   <details><summary>Conversa</summary>
     {canInbox?<><fieldset>
       {pick('Situação da conversa','conversation',[['open','Aberta'],['closed','Resolvida'],['none','Sem conversa']])}
       {pick('Última mensagem','lastFrom',[['inbound','Do cliente'],['outbound','Da equipe'],['none','Sem mensagem']])}
     </fieldset>{!facts.threads&&<button type="button" onClick={retry}>Recarregar conversas</button>}</>:<small>É necessário acesso à Inbox.</small>}
   </details>
   <details open><summary>Contato disponível</summary><fieldset>
     {pick('Contato disponível','contact',[['email','Com e-mail'],['phone','Com telefone'],['both','Telefone e e-mail'],['either','Telefone ou e-mail'],['neither','Sem contato']])}
     {input('Busca geral','search')}
   </fieldset></details>
   <Button type="button" variant="outline" onClick={reset}>Limpar filtros</Button>
 </div>;
}
