import {useEffect,useState,useRef,type FormEvent} from 'react';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import {Building2,ArrowLeft,Plus,Search,Pencil,X,MapPin,RefreshCw,ClipboardList,DoorOpen} from 'lucide-react';
import {useAuth} from '../../core/auth/AuthProvider';
import {PERMISSIONS} from '../../core/auth/permissions';
import {useAppRouter,AppLink} from '../../core/router/router';
import {list,save,occupancy,status,type Building,type Unit,type RequestItem} from './store';
import './condo.css';
import {PropertyAdmin} from './PropertyAdmin';

type Edit = {kind:'building';row?:Building}|{kind:'unit';row?:Unit}|{kind:'request';row?:RequestItem};
const titles={building:'condomínio',unit:'unidade',request:'ocorrência'};
const clean=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const message=(e:unknown)=>e instanceof Error?e.message:'Não foi possível carregar esta seção.';
const href='/interno/condominios';
export function Condominiums(){
 const auth=useAuth(),{search,navigate}=useAppRouter(),client=useQueryClient();
 const edit=auth.hasPermission(PERMISSIONS.CONDO_MANAGE);
 const [filter,setFilter]=useState(''),[archive,setArchive]=useState(false);
 const [form,setForm]=useState<Edit>(),[tab,setTab]=useState<'unit'|'request'|'management'>('unit');
 const [stage,setStage]=useState('');
 const key=['condos',auth.user?.id],id=new URLSearchParams(search).get('id');
 const buildings=useQuery({queryKey:[...key,'building'],queryFn:()=>list('building')});
 const current=buildings.data?.find(b=>b.id===id);
 const units=useQuery({queryKey:[...key,'unit',id],queryFn:()=>list('unit',current?.id),enabled:!!current});
 const requests=useQuery({queryKey:[...key,'request',id],queryFn:()=>list('request',current?.id),enabled:!!current});
 const refresh=()=>client.invalidateQueries({queryKey:key});
 const displayed=(buildings.data||[]).filter(b=>b.archived===archive&&clean([b.name,b.manager,b.address].join(' ')).includes(clean(filter)));
 const homes=units.data||[], tickets=requests.data||[];
 const activeUnits=homes.filter(u=>!u.archived);
 const visibleTickets=tickets.filter(x=>!stage||x.status===stage);
 const unitName=(value:string|null)=>value?homes.find(u=>u.id===value)?.label||'Unidade':'Área comum';
 const pending=buildings.isLoading||(current&&(units.isLoading||requests.isLoading));
 const problem=buildings.error||(current&&(units.error||requests.error));
 const saved=async(changed?:Building)=>{
    if(changed){setArchive(changed.archived);setFilter('');}
    await refresh();
    setForm(undefined);
    if(changed)navigate(href+'?id='+encodeURIComponent(changed.id));
 };
 useEffect(()=>{setStage('');setTab('unit');setForm(undefined)},[id]);
 return <section className="hp-condo">
  <header><div><div className="hc-over"><Building2 size={16}/> HÁRPIA PATRIMONIAL</div><h1>Gestão de Condomínios</h1></div>
    <div className="hc-row"><button onClick={()=>void refresh()} aria-label="Atualizar lista"><RefreshCw size={16}/></button>
    {edit&&!id&&<button className="hc-go" onClick={()=>setForm({kind:'building'})}><Plus size={16}/> Novo condomínio</button>}</div></header>
  {id&&<AppLink href={href}><ArrowLeft size={15}/> Todos os condomínios</AppLink>}
  {pending?<p role="status">Carregando registros…</p>:problem?<p role="alert">{message(problem)}</p>:!id?<><div className="hc-bar"><label className="hc-row"><Search size={17}/><input value={filter} type="search" placeholder="Buscar nome, endereço ou síndico" onChange={e=>setFilter(e.target.value)}/></label>
  <button aria-pressed={archive} onClick={()=>setArchive(!archive)}>{archive?'Ver ativos':'Ver arquivados'}</button></div>
  <div className="hc-grid">{displayed.map(b=><AppLink className="hc-card" key={b.id} href={href+'?id='+b.id}><Building2 size={24}/><strong>{b.name}</strong><small><MapPin size={13}/> {b.address}</small>{b.manager&&<span>Síndico · {b.manager}</span>}</AppLink>)}</div>
  {!displayed.length&&<p className="hc-empty">{filter?'Nenhum resultado para essa busca.':archive?'Nenhum condomínio arquivado.':'Nenhum condomínio cadastrado.'}</p>}</>:!current?<p role="alert">Condomínio indisponível.</p>:<>
   <article className="hc-card"><header><h2>{current.name}{current.archived?' · Arquivado':''}</h2>
    {edit&&<button onClick={()=>setForm({kind:'building',row:current})}><Pencil size={15}/> Editar condomínio</button>}</header>
    <span>{current.address}</span><span>{[current.manager&&'Síndico · '+current.manager,current.contact].filter(Boolean).join(' · ')}</span>
    {current.notes&&<p>{current.notes}</p>}
   </article>
   <div className="hc-bar"><div className="hc-row"><button aria-pressed={tab==='unit'} onClick={()=>setTab('unit')}><DoorOpen size={17}/> Unidades ({activeUnits.length})</button>
   <button aria-pressed={tab==='request'} onClick={()=>setTab('request')}><ClipboardList size={17}/> Ocorrências ({tickets.filter(x=>x.status!=='resolved').length} em aberto)</button>{edit&&<button aria-pressed={tab==='management'} onClick={()=>setTab('management')}>Administração imobiliária</button>}</div>
    {edit&&tab!=="management"&&!current.archived&&<button className="hc-go" onClick={()=>setForm(tab==='unit'?{kind:'unit'}:{kind:'request'})}><Plus size={16}/> Nova {titles[tab]}</button>}</div>
   {tab==='management'?(edit&&auth.user&&<PropertyAdmin key={current.id} building={current} units={homes} uid={auth.user.id}/>):tab==='unit'?<>{homes.map(u=><div key={u.id} className="hc-line"><strong>{u.label}</strong><span>{u.archived?'Arquivada':occupancy[u.occupancy]}</span><span>{u.contact}</span>
    {edit&&!current.archived&&<button onClick={()=>setForm({kind:'unit',row:u})} aria-label={'Editar unidade '+u.label}><Pencil size={15}/> Editar</button>}</div>)}
    {!homes.length&&<p className="hc-empty">Nenhuma unidade cadastrada.</p>}</>:<>
    <select aria-label="Filtrar por situação" value={stage} onChange={e=>setStage(e.target.value)}><option value="">Todas as situações</option>{Object.entries(status).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>
    {visibleTickets.map(r=><div key={r.id} className="hc-line"><div><strong>{r.title}</strong><p>{r.notes}</p></div><div>{unitName(r.unit_id)}<p>{r.owner_name}</p></div><div>{status[r.status]}<p>{r.due_date&&'Prazo · '+r.due_date.split('-').reverse().join('/')}</p></div>
    {edit&&!current.archived&&<button onClick={()=>setForm({kind:'request',row:r})}><Pencil size={15}/> Editar</button>}</div>)}
    {!visibleTickets.length&&<p className="hc-empty">Nenhuma ocorrência nesta seleção.</p>}</>}
   </>}
  {form&&edit&&<RecordDialog item={form} condo={current} units={homes} close={()=>setForm(undefined)} saved={saved}/>}
 </section>
}

function RecordDialog({item,condo,units,close,saved}:{item:Edit;condo?:Building;units:Unit[];close:()=>void;saved:(row?:Building)=>Promise<void>}){
 const ref=useRef<HTMLDialogElement>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{const dialog=ref.current!;dialog.showModal();return ()=>dialog.close()},[]);
 async function submit(event:FormEvent<HTMLFormElement>){
   event.preventDefault();if(busy)return;
   const data=new FormData(event.currentTarget),v=(key:string)=>String(data.get(key)||'').trim();
   setBusy(true);setError('');
   try{
     const archived=data.has('archived');
     if(item.kind==='building'){
       if(!v('name')||!v('address'))throw Error('Informe nome e endereço.');
       const row=await save('building',{name:v('name'),address:v('address'),manager:v('manager'),contact:v('contact'),notes:v('notes'),archived},item.row);
       await saved(row);
     }else{
       if(!condo||condo.archived)throw Error('Selecione um condomínio ativo.');
       if(item.kind==='unit'){
          if(!v('label'))throw Error('Informe a identificação da unidade.');
          await save('unit',{condo_id:condo.id,label:v('label'),contact:v('contact'),occupancy:v('occupancy') as Unit['occupancy'],archived},item.row);
       }else{
          if(!v('title'))throw Error('Informe o assunto.');
          await save('request',{condo_id:condo.id,unit_id:v('unit_id')||null,title:v('title'),notes:v('notes'),status:v('status') as RequestItem['status'],owner_name:v('owner_name'),due_date:v('due_date')||null},item.row);
       }
       await saved();
     }
   }catch(err){setError(message(err));setBusy(false)}
 }
 const field=(title:string,key:string,max:number,required=false)=><label>{title}<input required={required} maxLength={max} name={key} defaultValue={String((item.row as Record<string,unknown>|undefined)?.[key]??'')}/></label>;
 return <dialog ref={ref} aria-labelledby="hc-title" onCancel={e=>{e.preventDefault();if(!busy)close()}}><form onSubmit={submit}>
 <header><h2 id="hc-title">{item.row?'Editar':item.kind==='building'?'Novo':'Nova'} {titles[item.kind]}</h2><button type="button" aria-label="Fechar" onClick={close} disabled={busy}><X size={18}/></button></header>
 {item.kind==='building'?<>{field('Nome','name',180,true)}{field('Endereço','address',350,true)}{field('Síndico ou responsável','manager',150)}</>:item.kind==='unit'?<>
 {field('Bloco e unidade','label',80,true)}<label>Ocupação<select name="occupancy" defaultValue={item.row?.occupancy}>{Object.entries(occupancy).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label></>:<>
 {field('Assunto','title',180,true)}
 <label>Local<select name="unit_id" defaultValue={item.row?.unit_id??''}><option value="">Área comum</option>{units.filter(u=>!u.archived||u.id===item.row?.unit_id).map(u=><option value={u.id} key={u.id}>{u.label}</option>)}</select></label>
 {field('Responsável','owner_name',150)}
 <label>Prazo<input type="date" name="due_date" defaultValue={item.row?.due_date||''}/></label>
 <label>Situação<select name="status" defaultValue={item.row?.status}>{Object.entries(status).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label></>}
 {item.kind!=='request'&&field('Contato','contact',160)}
 {item.kind!=='unit'&&<label>Observações<textarea name="notes" maxLength={3000} rows={3} defaultValue={item.row?.notes}/></label>}
 {item.kind!=='request'&&item.row&&<label className="hc-row"><input type="checkbox" name="archived" defaultChecked={item.row.archived}/> Arquivado</label>}
 {error&&<p role="alert">{error}</p>}
 <button className="hc-go" disabled={busy} type="submit">{busy?'Salvando…':'Salvar'}</button>
 </form></dialog>;
}