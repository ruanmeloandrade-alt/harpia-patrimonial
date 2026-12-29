import {useState} from 'react';
import {Plus,Trash2,X} from 'lucide-react';
import {Input} from '../../shared/crm/input';
import {cn} from '../../shared/crm/utils';
import {configuredConditions,configuredPeriods,type StageRule,type StageWindow} from '../automations/stageRules';
import '../agenda/agenda.css';

type Item={name:string;id:string;active?:boolean};
type Shared={config:Record<string,string>;change:(k:string,v:string)=>void};
type ConditionProps=Shared & {assignees:Item[];fields:Item[];tags:Item[]};
const fieldNames:Record<string,string>={'lead.assigneeId':'Usuário responsável','lead.sourceMetadata.value':'Venda','lead.tagIds':'Tags','lead.email':'E-mail','lead.source':'Fonte do lead','lead.whatsapp':'WhatsApp','lead.name':'Nome'};

export function StageConditions({config,change,tags,assignees,fields}:ConditionProps){
 const [open,setOpen]=useState(false);
 let rules:StageRule[];
 try{rules=configuredConditions(config)}catch{return <p role="alert">Não foi possível ler as condições deste gatilho.</p>}
 const save=(r:StageRule[])=>change('stageRules',JSON.stringify(r));
 const add=(field:string,operator='equals')=>{
  save([...rules,{field,operator,value:''}]);setOpen(false);
 };
 const patch=(ix:number,p:Partial<StageRule>)=>save(rules.map((r,i)=>i===ix?{...r,...p}:r));
 const menu="text-left rounded text-xs px-2 py-1.5 hover:bg-accent";
 const extensions=fields.filter(f=>f.active!==false);
 const options=['source','medium','campaign','content','term','referrer'].map(k=>'utm_'+k);
 return <div className="hp-agenda"><div className="space-y-2">
  {rules.map((r,i)=>{
   const choices=r.field==='lead.assigneeId'?assignees:r.field==='lead.tagIds'?tags:undefined;
   const title=r.operator==='empty'&&r.field==='lead.tagIds'?'Sem tags':fieldNames[r.field]??extensions.find(f=>'lead.customFields.'+f.id===r.field)?.name??r.field.split('.').at(-1);
   const sale=r.field==='lead.sourceMetadata.value';
   return <div key={i} className="flex items-center gap-1.5 flex-wrap">
    <span className="text-[10px] font-semibold text-muted-foreground uppercase w-5">SE</span>
    <span className="text-[10px] rounded border border-border bg-muted/30 px-1.5 py-0.5 whitespace-nowrap">{title}</span>
    <button type="button" onClick={()=>save(rules.filter((_,j)=>j!==i))} className="ml-auto text-muted-foreground hover:text-destructive" aria-label="Remover condição"><X className="w-3.5 h-3.5"/></button>
    <div className="flex w-full gap-1.5 items-center">
     <PickerSelect className="max-w-[104px] h-7" value={r.operator}
      options={[{value:'equals',label:'é'},{value:'not_equals',label:'não é'},
       ...(sale?[{value:'gt',label:'maior que'},{value:'lt',label:'menor que'}]:[{value:'contains',label:'contém'},{value:'not_contains',label:'não contém'}]),
       {value:'empty',label:'vazio'},{value:'exists',label:'preenchido'}]}
      onChange={operator=>patch(i,{operator})}/>
     {!['empty','exists'].includes(r.operator)&&(choices?
      <PickerSelect className="flex-1" value={r.value} options={choices.map(c=>({value:c.id,label:c.name}))} onChange={value=>patch(i,{value})}/>:
      <Input value={r.value} required placeholder="valor" type={sale?'number':'text'} step={sale?'any':undefined} className="h-7 min-w-0 text-[11px] flex-1" onChange={e=>patch(i,{value:e.target.value})}/>)}
    </div>
   </div>
  })}
  <button type="button" disabled={rules.length>=30} aria-expanded={open} onClick={()=>setOpen(!open)} className="w-full text-left text-xs text-muted-foreground hover:text-foreground rounded border border-dashed border-border px-2 py-1.5 inline-flex items-center gap-1.5">
   <Plus className="w-3 h-3"/> Adicionar uma condição
  </button>
  {open&&<div role="group" aria-label="Condições do lead" className="grid max-h-[300px] overflow-y-auto border border-border shadow-lg bg-card rounded-md p-1">
   <span className="text-[10px] text-muted-foreground">Lead</span>
   <button type="button" className={menu} onClick={()=>add('lead.tagIds','contains')}>Tags</button>
   <button type="button" className={menu} onClick={()=>add('lead.assigneeId')}>Usuário responsável</button>
   <button type="button" className={menu} onClick={()=>add('lead.sourceMetadata.value','gt')}>Venda</button>
   <button type="button" className={menu} onClick={()=>add('lead.tagIds','empty')}>Sem tags</button>
   {['lead.name','lead.source','lead.email','lead.whatsapp'].map(k=><button type="button" key={k} className={menu} onClick={()=>add(k)}>{fieldNames[k]}</button>)}
   {extensions.length>0&&<span className="text-[10px] text-muted-foreground">Campos personalizados</span>}
   {extensions.map(f=><button key={f.id} type="button" className={menu} onClick={()=>add('lead.customFields.'+f.id)}>{f.name}</button>)}
   <span className="text-[10px] text-muted-foreground">UTM</span>
   {options.map(u=><button type="button" key={u} className={menu} onClick={()=>add('lead.sourceMetadata.'+u)}>{u}</button>)}
  </div>}
  {!rules.length&&<em className="text-xs text-muted-foreground">Sem condições, dispara sempre que o lead cair nesta etapa.</em>}
 </div></div>;
}

const DAY_LABELS = ["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];

export function StagePeriods({config,change}:Shared){
 let activeWindows:StageWindow[];
 try{activeWindows=configuredPeriods(config)}catch{return <p role="alert">Não foi possível ler os períodos deste gatilho.</p>}
 const setWindows=(list:StageWindow[])=>change('stageWindows',JSON.stringify(list));
 const patchWindow=(i:number,p:Partial<StageWindow>)=>setWindows(activeWindows.map((e,j)=>i===j?{...e,...p}:e));
 const toggleDay=(ix:number,d:number)=>{
  const days=activeWindows[ix].days;
  patchWindow(ix,{days:days.includes(d)?days.filter(n=>n!==d):[...days,d]});
 };
 return <div className="hp-agenda">

       <div className="space-y-2">
        {activeWindows.map((win, wi) => (
         <div key={wi} className="space-y-2 rounded border border-border p-2">
          <div className="flex items-center justify-between">
           <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Período {wi + 1}
           </span>
           {activeWindows.length > 1 && (
            <button
             type="button"
             onClick={() => setWindows(activeWindows.filter((_, j) => j !== wi))}
             className="text-destructive/70 hover:text-destructive p-1"
             title="Remover período"
            >
             <Trash2 className="w-3 h-3" />
            </button>
           )}
          </div>
          <div className="flex items-center gap-1 flex-wrap">
           {DAY_LABELS.map((d, i) => {
            const on = win.days.includes(i);
            return (
             <button
              aria-pressed={on} key={i}
              type="button"
              onClick={() => toggleDay(wi, i)}
              className={cn(
               "text-[10px] h-6 px-1.5 rounded border",
               on
                ? "border-primary bg-primary/10 text-primary"
                : "border-border bg-background text-muted-foreground",
              )}
             >
              {d}
             </button>
            );
           })}
          </div>
          <div className="flex items-center gap-2">
           <Input
            type="time" required
            value={win.from}
            onChange={(e) => patchWindow(wi, { from: e.target.value })}
            className="h-8 text-xs"
           />
           <span className="text-xs text-muted-foreground">até</span>
           <Input
            type="time" required
            value={win.to}
            onChange={(e) => patchWindow(wi, { to: e.target.value })}
            className="h-8 text-xs"
           />
          </div>
         </div>
        ))}
        <button
         type="button"
         disabled={activeWindows.length>=21} onClick={() => setWindows([...activeWindows, { days: [1, 2, 3, 4, 5], from: "09:00", to: "18:00" }])}
         className="text-[11px] inline-flex items-center gap-1 px-2 py-1 rounded border border-primary/40 text-primary hover:bg-primary/10"
        >
         <Plus className="w-3 h-3" /> Adicionar período
        </button>
       </div>
</div>
}

function PickerSelect({
 prefix,
 value,
 options,
 onChange,
 className,
}: {
 prefix?: string;
 value: string;
 options: { value: string; label: string }[];
 onChange: (value: string) => void;
 className?: string;
}) {
 return (
  <select aria-label={prefix || "Selecionar opção"} value={value}
   className={cn("w-full h-8 min-w-0 rounded border border-border bg-background px-2 text-xs text-foreground",className)}
   onClick={e=>e.stopPropagation()} onChange={e=>onChange(e.target.value)}>
   {!options.some(o=>o.value===value) && <option value="">Selecionar</option>}
   {options.map(o=><option key={o.value} value={o.value}>{prefix ? `${prefix} ${o.label}` : o.label}</option>)}
  </select>
 );
}
