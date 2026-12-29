import {useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {ClipboardList,Settings2} from "lucide-react";
import {Button} from "../../shared/crm/button";
import {Dialog,DialogContent,DialogDescription,DialogTitle} from "../../shared/crm/dialog";
import {managerRules,saveManagerRule} from "./managerRules";

type Pipeline={id:string;name:string;stages:Array<{id:string;name:string}>};
type Props={pipeline?:Pipeline|null;onCreate:()=>void;onManage:()=>void};
const options={move:"Mover de etapa ou funil",tag:"Adicionar tag",field:"Atualizar campo",bot:"Iniciar um SalesBot"};
type Action=keyof typeof options;
type Frequency="manual"|"once"|"daily"|"weekly"|"monthly";
const blank=()=>({id:undefined as string|undefined,name:"",prompt:"",stageIds:[] as string[],actions:[] as Action[],isDefault:false,frequency:"manual" as Frequency,firstRun:"",timezone:Intl.DateTimeFormat().resolvedOptions().timeZone});
const input="w-full rounded-md border border-border bg-background px-3 py-2 text-sm";
function localTime(iso:string){
  const date=new Date(iso);
  return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
}
export function CrmManagerButton(props:Props){
  return <Manager key={props.pipeline?.id} {...props}/>;
}
function Manager({pipeline,onCreate,onManage}:Props){
  const [open,setOpen]=useState(false);
  const [form,setForm]=useState(blank);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const read=managerRules;
  const save=saveManagerRule;
  const rules=useQuery({queryKey:["manager-rules",pipeline?.id],enabled:open&&!!pipeline,
    queryFn:()=>read({data:{pipelineId:pipeline!.id}}),staleTime:0});
  type Row=NonNullable<typeof rules.data>[number];
  function edit(row?:Row){
    setNotice("");
    setForm(row?{id:row.id,name:row.name,prompt:row.prompt,stageIds:row.stage_ids,
      actions:row.allowed_actions as Action[],isDefault:row.is_default,
      frequency:(row.schedule?.frequency??"manual") as Frequency,
      firstRun:row.schedule?.firstRun?localTime(row.schedule.firstRun):"",timezone:Intl.DateTimeFormat().resolvedOptions().timeZone}:blank());
  }
  async function submit(event:React.FormEvent){
    event.preventDefault();
    if(!pipeline||busy)return;
    setBusy(true);setNotice("");
    try{
      const result=await save({data:{...form,pipelineId:pipeline.id,firstRun:form.frequency!=="manual"&&form.firstRun?new Date(form.firstRun).toISOString():null}},rules.data?.find(r=>r.id===form.id)?.revision);
      setForm(old=>({...old,id:result.id}));await rules.refetch();setNotice("Regra salva neste workspace.");
    }catch(error){setNotice(error instanceof Error?error.message:"Falha ao salvar.");}
    finally{setBusy(false);}
  }
  return <>
    <div className="inline-flex items-center gap-1">
      <Button variant="outline" size="sm" onClick={()=>{setOpen(true);setNotice("Execução com IA indisponível. Você pode configurar e salvar regras.");}}
        onContextMenu={e=>{e.preventDefault();setNotice("");setOpen(true);}}><ClipboardList/>Gestor de CRM</Button>
      <Button variant="outline" size="icon" aria-label="Configurar Gestor de CRM" onClick={()=>{setNotice("");setOpen(true);}}><Settings2 className="size-4"/></Button>
    </div>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
      <DialogTitle>Configurar Gestor de CRM</DialogTitle>
      <DialogDescription>{pipeline?.name} · Configure as regras antes de conectar a OpenAI.</DialogDescription>
      {rules.isError&&<p role="alert">{rules.error.message}</p>}
      {pipeline&&<form onSubmit={submit} className="grid gap-3 text-sm">
        <label>Regra<select className={input} value={form.id??""} onChange={e=>edit(rules.data?.find(r=>r.id===e.target.value))}><option value="">Nova regra</option>{rules.data?.map(r=><option key={r.id} value={r.id}>{r.name}{r.is_default?" · padrão":""}</option>)}</select></label>
        <label>Nome<input className={input} required maxLength={120} value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
        <fieldset><legend>Etapas de origem</legend><div className="flex flex-wrap gap-3">
          <label><input type="checkbox" checked={!form.stageIds.length} onChange={()=>setForm({...form,stageIds:[]})}/> Funil inteiro</label>
          {pipeline.stages.map(s=><label key={s.id}><input type="checkbox" checked={form.stageIds.includes(s.id)} onChange={e=>setForm({...form,stageIds:e.target.checked?[...form.stageIds,s.id]:form.stageIds.filter(id=>id!==s.id)})}/> {s.name}</label>)}</div></fieldset>
        <fieldset><legend>Ações permitidas</legend><div className="grid grid-cols-2 gap-2">{(Object.keys(options) as Action[]).map(k=><label key={k}><input type="checkbox" checked={form.actions.includes(k)} onChange={e=>setForm({...form,actions:e.target.checked?[...form.actions,k]:form.actions.filter(a=>a!==k)})}/> {options[k]}</label>)}</div></fieldset>
        <label>Instruções do gestor<textarea required maxLength={20000} rows={5} className={input} value={form.prompt} onChange={e=>setForm({...form,prompt:e.target.value})}/></label>
        <label>Frequência<select className={input} value={form.frequency} onChange={e=>setForm({...form,frequency:e.target.value as Frequency})}>{Object.entries({manual:"Manual",once:"Data específica",daily:"Diária",weekly:"Semanal",monthly:"Mensal"}).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
        {form.frequency!=="manual"&&<label>Primeira execução · {form.timezone}<input required type="datetime-local" className={input} value={form.firstRun} onChange={e=>setForm({...form,firstRun:e.target.value})}/></label>}
        <label><input type="checkbox" checked={form.isDefault} onChange={e=>setForm({...form,isDefault:e.target.checked})}/> Usar como regra padrão deste workspace</label>
        <Button disabled={busy||rules.isLoading||rules.isError} type="submit">{busy?"Salvando…":"Salvar regra"}</Button>
      </form>}
      {notice&&<p role="status" className="text-sm">{notice}</p>}
      <div className="flex gap-3 text-xs"><button onClick={()=>{setOpen(false);onCreate();}}>Novo funil</button><button disabled={!pipeline} onClick={()=>{setOpen(false);onManage();}}>Organizar etapas</button></div>
    </DialogContent></Dialog>
  </>;
}
