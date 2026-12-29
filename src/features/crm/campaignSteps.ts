export type Rotation = {phrases:string[];intervals_ms:number[]};
export function campaignStep(plan: Rotation,index:number,lead:{name:string;email?:string|null}) {
 if(!Number.isInteger(index)||index<0||index>=500||!plan.phrases.length||!plan.intervals_ms.length)throw Error('Lote inválido.');
 const text=plan.phrases[index%plan.phrases.length]
  .replace(/\{\{\s*(nome|email|name)\s*\}\}/gi,(_,field:string)=>field.toLowerCase()==="email"?(lead.email??""):lead.name)
  .trim();
 const wait=plan.intervals_ms[index%plan.intervals_ms.length];
 if(!text||text.length>4096||!Number.isInteger(wait)||wait<500||wait>15000)throw Error('Verifique as frases e os intervalos.');
 return {text,wait};
}

export type Result='skipped'|'review'|'sent';
export type Run = Rotation & {id:string;recipient_ids:string[];outcomes:Result[];in_flight:boolean;cancelled:boolean;revision:number};
export async function runCampaign<T extends Run>(initial:T,ops:{
  change:(current:T,patch:Partial<Pick<Run,'outcomes'|'in_flight'|'cancelled'>>)=>Promise<T>;
  deliver:(row:T,index:number)=>Promise<Result>;
  stopped:()=>boolean;
  sleep:(ms:number)=>Promise<void>;
}){
 let job=initial;
 while(job.outcomes.length<job.recipient_ids.length&&!job.cancelled&&!ops.stopped()){
  if(job.in_flight)throw Error('Existe uma entrega sem confirmação. Confira a conversa antes de prosseguir.');
  const i=job.outcomes.length;
  job=await ops.change(job,{in_flight:true});
  // A transport timeout has an uncertain outcome. Never retry that recipient automatically.
  let status:Result='review';
  try{status=ops.stopped()?'skipped':await ops.deliver(job,i)}catch{/* review */}
  job=await ops.change(job,{in_flight:false,outcomes:[...job.outcomes,status]});
  if(status==='review'||ops.stopped())break;
  if(i+1<job.recipient_ids.length)await ops.sleep(job.intervals_ms[i%job.intervals_ms.length]);
 }
 return job;
}
