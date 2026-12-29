import {useEffect,useRef,useState,type FormEvent} from 'react';
import {useQuery} from '@tanstack/react-query';
import {requireSupabase} from '../../core/supabase/client';
import {money,day,days,rate,nowBR,balances,schedule,kinds,type Entry,type Kind} from './ledger';
import type {Building,Unit} from './store';

const table=()=>requireSupabase().from('harpia_property_records');
const states:Record<string,string>={open:'Em aberto',requested:'Solicitada',quoted:'Orçamento recebido',scheduled:'Agendada',resolved:'Concluída',judicial:'Acordo judicial',private:'Acordo extrajudicial',paid:'Liquidado'};
const menus={lease:'Contratos',due:'Cobranças',late:'Inadimplência',agreement:'Negociações',cash:'Fluxo de caixa',bill:'Contas a pagar',transfer:'Proprietários',maintenance:'Manutenções',insurance:'Seguro incêndio'};
type View=keyof typeof menus;
type Form={kind:Kind;row?:Entry;invoice?:ReturnType<typeof schedule>[number]};
const createKinds=(Object.keys(kinds) as Kind[]).filter(k=>k!=='receipt');
async function load(id:string){
 const all:Entry[]=[];
 for(let i=0;;i+=250){
  const {data,error}=await table().select('*').eq('condo_id',id).order('due_date',{ascending:false}).order('id').range(i,i+249);
  if(error)throw Error('Não foi possível consultar os dados financeiros.');
  all.push(...data);
  if(data.length<250)return all;
 }
}
export function PropertyAdmin({building,units,uid}:{building:Building;units:Unit[];uid:string}){
 const [unit,setUnit]=useState(''),[owner,setOwner]=useState(''),[tab,setTab]=useState<View>('lease');
 const [form,setForm]=useState<Form>(),[showArchive,setArchive]=useState(false);
 const [today,setToday]=useState(nowBR);
 useEffect(()=>{const t=setInterval(()=>setToday(nowBR()),60000);return ()=>clearInterval(t)},[]);
 const query=useQuery({queryKey:['condos',uid,'records',building.id],queryFn:()=>load(building.id)});
 if(query.isLoading)return <p role="status">Carregando contratos e lançamentos…</p>;
 if(!query.data||query.error)return <p role="alert">Não foi possível consultar a administração imobiliária. <button onClick={()=>void query.refetch()}>Tentar de novo</button></p>;
 const all=query.data.filter(r=>!unit||unit===r.unit_id);
 const owners=[...new Set(all.map(r=>r.owner_name).filter(Boolean))].sort();
 const rows=all.filter(r=>!owner||owner===r.owner_name);
 const label=(id:string)=>units.find(u=>u.id===id)?.label||'Unidade';
 const cash=balances(rows);
 let pending:ReturnType<typeof schedule>=[];
 let issue='';
 try{pending=schedule(rows,today)}catch(e){issue=e instanceof Error?e.message:'Confira os dados dos contratos.'}
 const late=pending.filter(p=>p.late);
 const alerts=rows.filter(r=>!r.archived&&((['lease','insurance'].includes(r.kind)&&r.end_date&&days(today,r.end_date)<=30)||(r.kind==='bill'&&!r.settled_on&&days(today,r.due_date)<=7)||(r.kind==='maintenance'&&r.state!=='resolved'&&days(today,r.due_date)<=7)));
 const shown=rows.filter(r=>r.archived===showArchive&&(tab==='cash'?!!r.settled_on:r.kind===tab)).sort((a,b)=>(b.settled_on||b.due_date).localeCompare(a.settled_on||a.due_date));
 const canEdit=!building.archived;
 const available=units.filter(u=>!u.archived);
 return <section className="hc-admin">
  <div className="hc-bar"><h2>Administração imobiliária</h2><div className="hc-row">
  <select aria-label="Imóvel" value={unit} onChange={e=>{setUnit(e.target.value);setOwner('')}}><option value="">Todas as unidades</option>{units.map(u=><option key={u.id} value={u.id}>{u.label}</option>)}</select>
  <select aria-label="Proprietário" value={owner} onChange={e=>setOwner(e.target.value)}><option value="">Todos os proprietários</option>{owners.map(o=><option key={o}>{o}</option>)}</select></div></div>
  {issue&&<p role="alert">{issue}</p>}
  <div className="hc-grid">{([['Saldo realizado',cash.net,'cash'],['Contas em aberto',cash.unpaid,'bill'],['Em atraso',late.reduce((s,p)=>s+p.total,0),'late']] as const).map(([title,value,key])=><button key={title} className="hc-card" onClick={()=>{setArchive(false);setTab(key)}}><span>{title}</span><strong>{money(value)}</strong></button>)}</div>
  {!!alerts.length&&<details className="hc-card" open><summary>Avisos de vencimento e manutenção ({alerts.length})</summary>{alerts.map(r=><button key={r.id} onClick={()=>setTab(r.kind as View)}>{day((r.kind==='lease'||r.kind==='insurance'?r.end_date:null)||r.due_date)} · {label(r.unit_id)} · {r.title}</button>)}</details>}
  <div className="hc-bar"><div className="hc-row">{(Object.keys(menus) as View[]).map(v=><button key={v} aria-pressed={tab===v} onClick={()=>{setTab(v);setArchive(false)}}>{menus[v]}</button>)}</div></div>
  {tab==='due'||tab==='late'?<>
   <p>Vencimentos até os próximos 31 dias. Juros simples por dia com mês de 30 dias, multa e honorários sobre aluguel e encargos. A geração da lista não envia cobranças.</p>
   {(tab==='late'?late:pending).map(inv=><article className="hc-line" key={inv.lease.id+inv.date}>
    <div><strong>{label(inv.lease.unit_id)} · {inv.lease.title}</strong><p>{day(inv.date)} · {inv.late?inv.late+' dias em atraso':'A vencer'}{inv.adjusted?' · Reajuste anual aplicado':''}</p></div>
    <div>{money(inv.total)}<p>Base {money(inv.principal)} · Juros {money(inv.interest)} · Multa {money(inv.fine)} · Honorários {money(inv.fee)}</p></div>
    <div>{inv.lease.owner_name}<p>Repasse previsto {money(rate(inv.total,inv.lease.split_bp))}</p></div>
    {canEdit&&<div className="hc-row"><button onClick={()=>setForm({kind:'receipt',invoice:inv})}>Registrar recebimento</button>{inv.late>0&&<button onClick={()=>setForm({kind:'agreement',invoice:inv})}>Negociar</button>}</div>}
   </article>)}
   {!(tab==='late'?late:pending).length&&!issue&&<p className="hc-empty">Sem cobranças nesta seleção.</p>}
  </>:<>
  {tab==='cash'&&<div className="hc-card">Entradas {money(cash.inflow)} · Despesas {money(cash.outflow)} · Repasses {money(cash.transfers)}<small>O caixa considera apenas lançamentos liquidados. Registre os pagamentos feitos fora da plataforma.</small></div>}
  {tab==='transfer'&&<div className="hc-card"><strong>Conta corrente por proprietário</strong>{[...cash.owners].map(([name,value])=><p key={name}>{name} · {money(value)}</p>)}<small>Percentual dos recebimentos menos os repasses registrados. Nenhuma transferência bancária é iniciada.</small></div>}
  {tab==='insurance'&&<p>Registre cotações ou apólices externas e acompanhe parcelas e vigência. Contratação e emissão dependem de integração com a seguradora.</p>}
  <div className="hc-bar"><button aria-pressed={showArchive} onClick={()=>setArchive(!showArchive)}>{showArchive?'Voltar aos ativos':'Ver arquivados'}</button>
   {canEdit&&tab!=='cash'&&createKinds.includes(tab)&&<button className="hc-go" disabled={!available.length} onClick={()=>setForm({kind:tab})}>Adicionar · {kinds[tab]}</button>}</div>
   {!available.length&&<p>Cadastre uma unidade ativa para iniciar.</p>}
   {shown.map(r=><article className="hc-line" key={r.id}>
     <div><strong>{r.title}</strong><p>{label(r.unit_id)} · {r.party||r.owner_name}</p><p>{r.notes}</p></div>
     <div>{money(r.amount)}<p>{day(r.settled_on||r.due_date)}{r.end_date?' até '+day(r.end_date):''}</p>{r.installments>1&&<p>{r.installments} parcelas · média {money(Math.round(r.amount/r.installments))}</p>}</div>
     <div>{r.kind==='lease'?r.owner_name:r.kind==='insurance'?'Controle de vigência':states[r.state]}<p>{r.kind==='lease'?'Encargos '+money(r.charges)+' · Reajuste anual '+r.increase_bp/100+'%':kinds[r.kind]}</p></div>
     {canEdit&&<button onClick={()=>setForm({kind:r.kind,row:r})}>Editar</button>}
   </article>)}
   {!shown.length&&<p className="hc-empty">Sem registros nesta seleção.</p>}
  </>}
  {form&&canEdit&&<PropertyDialog {...form} units={units} condo={building.id} unit={unit} owner={owner} close={()=>setForm(undefined)} saved={async()=>{setForm(undefined);await query.refetch()}}/>}
 </section>
}

function PropertyDialog({kind,row:r,invoice:inv,unit,units,owner,condo,close,saved}:Form&{units:Unit[];unit:string;owner:string;condo:string;close:()=>void;saved:()=>Promise<void>}){
 const ref=useRef<HTMLDialogElement>(null);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{const el=ref.current!;el.showModal();return ()=>el.close()},[]);
 const lease=inv?.lease;
 const settlement=kind==='receipt'||kind==='transfer';
 const options=kind==='agreement'?['requested','private','judicial','resolved']:kind==='maintenance'?['requested','quoted','scheduled','resolved']:[];
 const pct=(name:keyof Entry,label:string,initial=0)=><label>{label} (%)<input name={name} required type="number" min={name==='increase_bp'?-100:0} max="100" step="0.01" defaultValue={r?Number(r[name])/100:initial}/></label>;
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy)return;
  const f=new FormData(e.currentTarget);
  const val=(name:string)=>String(f.get(name)||'').trim();
  const cents=(name:string)=>Math.round(Number(val(name))*100);
  const date=val('settled_on')||null;
  const changes={
    condo_id:condo,unit_id:r?.unit_id||lease?.unit_id||val('unit_id'),kind,title:val('title'),
    owner_name:r?.kind==='receipt'?r.owner_name:lease?.owner_name||val('owner_name'),party:val('party'),
    amount:cents('amount'),charges:cents('charges'),notes:val('notes'),due_date:val('due_date'),
    end_date:val('end_date')||null,settled_on:date,state:date?'paid':val('state')||'open',
    split_bp:kind==='receipt'?(r?.split_bp??lease?.split_bp??0):cents('split_bp'),
    increase_bp:cents('increase_bp'),interest_bp:cents('interest_bp'),fine_bp:cents('fine_bp'),fee_bp:cents('fee_bp'),
    installments:Number(val('installments'))||1,source_id:r?.source_id||(kind==='receipt'?lease?.id??null:null),
    archived:f.has('archived')
  };
  if(!changes.title||!changes.unit_id||changes.end_date&&changes.end_date<changes.due_date){setError('Confira a unidade, a descrição e a ordem das datas.');return}
  if(kind==='lease'){
   try{schedule([{...changes,id:'new',revision:1,created_at:''}],changes.end_date!)}catch{setError('Confira os reajustes, encargos e prazo do contrato.');return}
  }
  setBusy(true);setError('');
  try{
    const q=r?table().update(changes).eq('id',r.id).eq('revision',r.revision):table().insert(changes);
    const {data,error:failure}=await q.select('id').maybeSingle();
    if(failure||!data){setError(failure?.code==='23505'?'O vencimento já possui recebimento ativo.':'Confira os dados e atualize a consulta antes de tentar novamente.');return}
    await saved()
  }catch{setError('Não foi possível confirmar o lançamento. Atualize a consulta antes de repetir.')}
  finally{setBusy(false)}
 }
 return <dialog ref={ref} aria-label={kinds[kind]} onCancel={e=>{e.preventDefault();if(!busy)close()}}>
  <form onSubmit={submit}><header><h2>{kinds[kind]}</h2><button type="button" disabled={busy} onClick={close}>Cancelar</button></header>
   <label>Unidade<select name="unit_id" required disabled={!!r||!!lease} defaultValue={r?.unit_id||lease?.unit_id||unit}><option value="">Selecione</option>{units.filter(u=>!u.archived||u.id===r?.unit_id||u.id===lease?.unit_id).map(u=><option key={u.id} value={u.id}>{u.label}</option>)}</select></label>
   <label>{kind==='insurance'?'Cotação ou apólice externa':'Descrição'}<input name="title" required maxLength={160} defaultValue={r?.title||(inv?inv.lease.title+' · '+day(inv.date):'')}/></label>
   <label>Proprietário<input name="owner_name" maxLength={180} required={kind==='lease'||kind==='transfer'} readOnly={!!lease||kind==='receipt'} defaultValue={r?.owner_name||lease?.owner_name||owner}/></label>
   <label>{kind==='maintenance'?'Fornecedor':kind==='insurance'?'Seguradora':kind==='lease'?'Locatário':'Interessado ou fornecedor'}<input name="party" maxLength={180} required={kind==='lease'} defaultValue={r?.party||lease?.party} readOnly={kind==='receipt'}/></label>
   <label>{kind==='maintenance'?'Orçamento':kind==='lease'?'Aluguel mensal':kind==='insurance'?'Prêmio total':'Valor'} (R$)<input name="amount" type="number" step="0.01" min={kind==='maintenance'?0:.01} max="9999999999.99" required defaultValue={r?r.amount/100:inv?inv.total/100:undefined}/></label>
   <label>{kind==='lease'?'Primeiro vencimento':kind==='insurance'?'Vigência a partir de':kind==='maintenance'?'Data prevista':kind==='transfer'?'Data de referência':'Vencimento'}<input name="due_date" type="date" readOnly={kind==='receipt'} required defaultValue={r?.due_date||inv?.date||nowBR()}/></label>
   {['insurance','lease'].includes(kind)&&<label>Fim da vigência<input name="end_date" type="date" required defaultValue={r?.end_date||''}/></label>}
   {kind==='lease'&&<>
     <label>Encargos mensais (R$)<input name="charges" type="number" min="0" step="0.01" defaultValue={(r?.charges||0)/100}/></label>
     {pct('split_bp','Repasse ao proprietário sobre o recebido',100)}
     {pct('increase_bp','Reajuste anual contratado')}{pct('interest_bp','Juros mensais')}{pct('fine_bp','Multa por atraso')}{pct('fee_bp','Honorários por atraso')}
     <small>O reajuste incide sobre o aluguel a cada 12 vencimentos. Alterações recalculam as parcelas em aberto. Os recebimentos já registrados permanecem no extrato.</small>
   </>}
   {['agreement','insurance'].includes(kind)&&<label>Parcelas<input type="number" required name="installments" min="1" max="120" step="1" defaultValue={r?.installments||1}/></label>}
   {(settlement||kind==='bill')&&<label>{kind==='bill'?'Data de pagamento, se já pago':'Data de liquidação'}<input type="date" name="settled_on" max={nowBR()} required={settlement} defaultValue={r?.settled_on||(settlement?nowBR():'')}/></label>}
   {settlement&&<small>Registre somente operações já realizadas. {kind==='receipt'?'Este valor dará baixa integral no vencimento.':''}</small>}
   {options.length>0&&<label>Situação<select name="state" defaultValue={r?.state||options[0]}>{options.map(o=><option key={o} value={o}>{states[o]}</option>)}</select></label>}
   <label>Observações<textarea name="notes" maxLength={3000} defaultValue={r?.notes}/></label>
   {r&&<label className="hc-row"><input name="archived" type="checkbox" defaultChecked={r.archived}/> Arquivar e retirar dos cálculos ativos</label>}
   {error&&<p role="alert">{error}</p>}
   <button className="hc-go" disabled={busy}>{busy?'Salvando…':'Salvar registro'}</button>
  </form>
 </dialog>
}
