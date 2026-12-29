export const kinds={lease:'Contrato',receipt:'Recebimento',bill:'Conta a pagar',transfer:'Repasse',maintenance:'Manutenção',insurance:'Seguro incêndio',agreement:'Negociação'};
export type Kind=keyof typeof kinds;
export type Entry = import('../../core/supabase/database.types').Database['public']['Tables']['harpia_property_records']['Row'];
export const money=(cents:number)=>(cents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export const day=(date:string)=>date.split('-').reverse().join('/');
export const nowBR=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const days=(a:string,b:string)=>(Date.parse(b)-Date.parse(a))/86400000;
export function addMonth(start:string,offset:number){
 const [year,month,d]=start.split('-').map(Number);
 const max=new Date(Date.UTC(year,month+offset,0)).getUTCDate();
 return new Date(Date.UTC(year,month-1+offset,Math.min(max,d))).toISOString().slice(0,10);
}
export function rate(cents:number,bp:number,n=1,d=1){
 const divisor=10000n*BigInt(d);
 const value=Number((BigInt(cents)*BigInt(bp)*BigInt(n)+divisor/2n)/divisor);
 if(!Number.isSafeInteger(value))throw Error('Montante acima do limite de cálculo.');
 return value;
}
export function balances(rows:Entry[]){
 const owners=new Map<string,number>();
 let inflow=0,outflow=0,unpaid=0,transfers=0;
 for(const row of rows){
  if(row.archived)continue;
  const key=row.owner_name.trim();
  if(row.kind==='receipt'){
   inflow+=row.amount;
   owners.set(key,(owners.get(key)||0)+rate(row.amount,row.split_bp));
  }else if(row.kind==='transfer'){
   transfers+=row.amount;
   owners.set(key,(owners.get(key)||0)-row.amount);
  }else if(row.kind==='bill'){
   if(row.settled_on)outflow+=row.amount;
   else unpaid+=row.amount;
  }
 }
 return {inflow,outflow,unpaid,transfers,owners,net:inflow-outflow-transfers};
}
export function schedule(rows:Entry[],today:string){
 const paid=new Set(rows.filter(r=>r.kind==='receipt'&&!r.archived).map(r=>r.source_id+'/'+r.due_date));
 const pending=[];
 for(const lease of rows.filter(r=>r.kind==='lease'&&!r.archived&&r.end_date)){
  let amount=lease.amount;
  for(let month=0;month<=600;month++){
   const date=addMonth(lease.due_date,month);
   if(date>lease.end_date!||days(today,date)>31)break;
   if(month>0&&month%12===0)amount=rate(amount,10000+lease.increase_bp);
   if(paid.has(lease.id+'/'+date))continue;
   const late=Math.max(0,days(date,today));
   const principal=amount+lease.charges;
   const interest=rate(principal,lease.interest_bp,late,30);
   const fine=late?rate(principal,lease.fine_bp):0;
   const fee=late?rate(principal,lease.fee_bp):0;
   const total=principal+interest+fine+fee;
   if(!Number.isSafeInteger(total)||total>999999999999)throw Error('Revise os percentuais e valores do contrato '+lease.title+'.');
   pending.push({lease,date,principal,late,interest,fine,fee,total,adjusted:month>0&&month%12===0});
  }
 }
 return pending.sort((a,b)=>a.date.localeCompare(b.date));
}
