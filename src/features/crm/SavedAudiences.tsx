import {useEffect, useState} from "react";
import {requireSupabase} from "../../core/supabase/client";
import {emptyFilters, type Filters} from "./audience";

type Item = {id:string; name:string; revision:number; filters:Filters; archived:boolean};
const table=()=> (requireSupabase() as any).from("harpia_audiences");

function normalize(input:unknown): Filters {
 const filters={...emptyFilters};
 if(input && typeof input==='object') {
   for (const key of Object.keys(emptyFilters) as (keyof Filters)[]) {
     const v=(input as Record<string,unknown>)[key];
     if(typeof v==='string') filters[key]=v;
   }
 }
 return filters;
}
export function SavedAudiences({filters,apply,canManage,invalid}:{filters:Filters;apply:(f:Filters)=>void;canManage:boolean;invalid:boolean}){
 const [items,setItems]=useState<Item[]>([]);
 const [selected,setSelected]=useState<Item|null>(null);
 const [name,setName]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [reload,refresh]=useState(0);

 useEffect(()=>{
   let active=true;
   void (async()=>{
     const {data,error}=await table().select("id,name,filters,revision,archived").order("updated_at",{ascending:false});
     if(!active)return;
     if(error){setError("Não foi possível carregar os públicos.");return;}
     setItems(data);
   })();
   return ()=>{active=false};
 },[reload]);
 function select(row:Item|null) {
   setSelected(row);setName(row?.name||"");setError("");setNotice("");
   apply(row?normalize(row.filters):{...emptyFilters});
 }
 async function save(mode:"save"|"archive"|"restore") {
   if(busy || !canManage || (!selected && mode!=="save"))return;
   setBusy(true);setNotice("");setError("");
   try {
     const values=mode==="save"?{name:name.trim(),filters}:{archived:mode==="archive"};
     const query=selected?table().update(values).eq("id",selected.id).eq("revision",selected.revision):table().insert(values);
     const {error,data}=await query.select("id,name,filters,revision,archived").maybeSingle();
     if(error||!data){
       setError(error?.code==="23505"?"Escolha outro nome. Já existe um público ativo com esse nome.":error?"Não foi possível salvar. Confira seu acesso.":"Outra pessoa alterou este público. Reabra a seleção para carregar a versão atual.");
     }else{
       select(data.archived?null:data);
       setNotice(mode==="save"?"Público salvo. Os contatos são recalculados conforme os filtros.":mode==="restore"?"Público restaurado.":"Público arquivado.");
     }
   }finally{refresh(i=>i+1);setBusy(false);}
 }
 return <section aria-label="Meus públicos">
   <fieldset disabled={busy}><legend>Públicos salvos</legend>
   <label>Selecionar público<select value={selected?.id??""} onChange={e=>select(items.find(i=>i.id===e.currentTarget.value)??null)}>
     <option value="">Novo público</option>
     {items.filter(i=>!i.archived||canManage).map(i=><option key={i.id} value={i.id}>{i.archived?"Arquivado · ":""}{i.name}</option>)}
   </select></label>
   {canManage&&<>
    <label>Nome do público<input value={name} disabled={selected?.archived} maxLength={120} onChange={e=>setName(e.target.value)}/></label>
    {!selected?.archived&&<button type="button" disabled={!name.trim() || invalid} onClick={()=>void save("save")}>{selected?"Atualizar público":"Criar público"}</button>}
    {selected&&<button type="button" onClick={()=>void save(selected.archived?"restore":"archive")}>{selected.archived?"Restaurar público":"Arquivar público"}</button>}
    {selected&&<button type="button" onClick={()=>select(null)}>Novo público</button>}
   </>}
   </fieldset>
   {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 </section>;
}
