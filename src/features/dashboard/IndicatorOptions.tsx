import {useState} from 'react';
import {Settings2} from 'lucide-react';
import {Popover, PopoverContent, PopoverTrigger} from '../../shared/crm/popover';
import {Button} from '../../shared/crm/button';

type Options = {label:string; onConfigure:()=>void; onRemove?:()=>void};
export function IndicatorOptions({label,onConfigure,onRemove}:Options){
  const [open,setOpen]=useState(false);
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <button type="button" className="hp-kpi-config" aria-label={'Opções do card · '+label} title="Opções do card">
        <Settings2 size={15}/>
      </button>
    </PopoverTrigger>
    <PopoverContent align="end" className="grid gap-2 p-2" aria-label={label}>
      <strong className="px-3 py-1 text-sm">{label}</strong>
      <Button type="button" variant="ghost" className="justify-start" onClick={()=>{setOpen(false);onConfigure();}}>Configurar indicador</Button>
      <Button type="button" variant="ghost" className="justify-start text-destructive" disabled={!onRemove}
        onClick={()=>{setOpen(false);onRemove?.();}}>Remover desta dashboard</Button>
      {!onRemove&&<small className="px-3">Mantenha pelo menos um indicador no painel.</small>}
    </PopoverContent>
  </Popover>;
}
