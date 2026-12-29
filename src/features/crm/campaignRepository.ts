import {requireSupabase} from '../../core/supabase/client';
import type {Database} from '../../core/supabase/database.types';


export type Campaign=Database['public']['Tables']['harpia_campaigns']['Row'];
export type Registration=Database['public']['Tables']['harpia_campaigns']['Insert'];
const campaigns=()=>requireSupabase().from('harpia_campaigns');

export async function history(){
 const {error,data}=await campaigns().select('*').order('created_at',{ascending:false}).limit(30);
 if(error)throw Error('Não foi possível consultar o histórico.');
 return data;
}
export async function register(input:Registration) {
 const {error,data}=await campaigns().insert(input).select('*').single();
 if(error||!data)throw Error('Registro não confirmado. Atualize o histórico antes de prosseguir.');
 return data;
}
export async function change(row:Campaign,patch:Partial<Pick<Campaign,'in_flight'|'outcomes'|'cancelled'>>){
 const {data,error}=await campaigns().update(patch).eq('id',row.id).eq('revision',row.revision).select('*').single();
 if(error||!data)throw Error('O público ou a campanha mudou. Confira o histórico antes de prosseguir.');
 return data;
}

async function request(path:string,options:RequestInit={}){
 const session=await requireSupabase().auth.getSession();
 const access=session.data.session?.access_token;
 if(!access||session.error)throw Error('Renove a sessão para operar as campanhas.');
 const response=await fetch('/api/crm/campanhas'+path,{
  ...options,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000),
  headers:{...options.headers,Authorization:'Bearer '+access}
 });
 if(response.status===422)throw Error('O canal não está conectado. Confira o WhatsApp de origem.');
 if(response.status===409)throw Error('A campanha mudou ou há uma rodada em curso. Atualize o histórico.');
 if(!response.ok)throw Error('Operação sem confirmação. Verifique o histórico antes de retomar.');
 return response;
}
export type RunnerStatus={id:string;stopping:boolean};
export async function running():Promise<RunnerStatus|null>{
 const data=await (await request('')).json();
 if(!('active' in data))throw Error('Processamento indisponível.');
 return data.active;
}
export async function startCampaign(row:Campaign){
 await request('/'+row.id+'/iniciar',{method:'POST',headers:{'X-Campaign-Revision':String(row.revision),'X-Campaign-Confirmed':'yes'}});
}
export async function pauseCampaign(id:string){
 await request('/'+id+'/pausar',{method:'POST'});
}
