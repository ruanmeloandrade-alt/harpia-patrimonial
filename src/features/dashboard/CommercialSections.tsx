import {useState} from 'react';
import {Settings2} from 'lucide-react';
import type {CrmState} from '../crm/domain';
import {Dialog,DialogContent,DialogTitle,DialogHeader,DialogDescription} from '../../shared/crm/dialog';
import {Button} from '../../shared/crm/button';
import type {SalesSettings,commercialInsights} from './commercialInsights';

type Props={state:CrmState;stats:ReturnType<typeof commercialInsights>;settings:SalesSettings;
 save:(next:SalesSettings)=>void;details:(title:string,ids:string[])=>void};

export function FinancialFields({state,draft,change}:{state?:CrmState;draft:SalesSettings;change:(d:SalesSettings)=>void}){
 const money=state?.customFieldDefinitions.filter(d=>d.active&&['number','currency','text'].includes(d.type))??[];
 return <fieldset className="grid gap-3 sm:grid-cols-3">
   <legend className="font-semibold mb-2">Receita/comissões e ROAS</legend>
   {([['revenue','Receita'],['commissions','Comissões'],['spend','Investimento em anúncios por contato']] as const).map(([key,label])=>
     <label key={key} className="grid gap-1 text-sm">{label}
       <select className="min-w-0 w-full rounded-md border p-2 bg-background" value={draft[key]} onChange={e=>change({...draft,[key]:e.target.value})}>
         <option value="">Dados da origem</option>
         {key==='revenue'&&<option value="lead:value">Valor da venda ganha</option>}
         {money.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}
         {draft[key]&&draft[key]!=='lead:value'&&!money.some(f=>f.id===draft[key])&&<option value={draft[key]} disabled>Campo indisponível</option>}
       </select>
     </label>)}
   <p className="sm:col-span-3 text-xs text-muted-foreground">Receita e comissões somam vendas ganhas dos contatos criados no período. O ROAS divide a receita pelo gasto atribuído a todos esses contatos. Registre zero quando não houver custo. Valores ausentes deixam a métrica sem dados.</p>
 </fieldset>;
}

function Group({title,rows,options,value,choose,details,caption,empty}:{
 title:string;rows:{label:string;ids:string[]}[];options:{id:string;name:string}[];value:string;choose:(id:string)=>void;
 details:Props['details'];caption:string;empty:string
}){
 const [open,setOpen]=useState(false);
 const [draft,edit]=useState(value);
 const max=Math.max(1,...rows.map(r=>r.ids.length));
 return <article>
   <div className="hp-insight-title"><h2>{title}</h2>
     <button type="button" aria-label={'Configurar '+title} title="Configurar" onClick={()=>{edit(value);setOpen(true)}}><Settings2 size={16}/></button>
   </div>
   <small>{caption}</small>
   <div className="hp-insight-values">{!rows.length?<p>{empty}</p>:rows.map((r,i)=>
     <button type="button" key={i} disabled={!r.ids.length} onClick={()=>details(r.label,r.ids)}>
       <span>{r.label}</span><b>{r.ids.length}</b><i style={{width:(100*r.ids.length/max)+'%'}}/>
     </button>)}</div>
   <Dialog open={open} onOpenChange={setOpen}><DialogContent>
     <DialogHeader><DialogTitle>Configurar {title}</DialogTitle><DialogDescription>Escolha o que exibir neste painel.</DialogDescription></DialogHeader>
     <select aria-label={title} className="w-full rounded-md border p-2 bg-background" value={draft} onChange={e=>edit(e.target.value)}>
       <option value="">Mostrar todos</option>
       {options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}
     </select>
     <div className="flex justify-end gap-2"><Button variant="outline" onClick={()=>setOpen(false)}>Cancelar</Button>
       <Button onClick={()=>{choose(options.some(o=>o.id===draft)?draft:'');setOpen(false)}}>Salvar</Button></div>
   </DialogContent></Dialog>
 </article>
}
export function CommercialSections({state,stats,save,settings,details}:Props){
 return <section className="hp-panels hp-insights" aria-label="Indicadores comerciais">
   <Group title="Da entrada ao fechamento" rows={stats.stageRows} options={state.pipelines} value={settings.stagePipeline} choose={stagePipeline=>save({...settings,stagePipeline})} details={details}
    caption={stats.scoped+' contatos · '+stats.closed+' ganhos · '+(stats.days===null?'Sem tempo de fechamento registrado':stats.days.toLocaleString('pt-BR',{maximumFractionDigits:1})+' dias em média ('+stats.dated+' com data)')} empty="Nenhuma etapa neste funil."/>
   <Group title="Etiquetas" rows={stats.tags} options={state.tags} value={settings.tag} choose={tag=>save({...settings,tag})} details={details} caption="Contatos por etiqueta" empty="Nenhuma etiqueta disponível."/>
   <Group title="Campos personalizados" rows={stats.custom} options={state.customFieldDefinitions.filter(d=>d.active)} value={settings.field} choose={field=>save({...settings,field})} details={details} caption="Contatos com o campo preenchido" empty="Nenhum campo disponível."/>
 </section>;
}
