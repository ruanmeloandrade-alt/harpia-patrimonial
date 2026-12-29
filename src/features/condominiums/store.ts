import {requireSupabase} from '../../core/supabase/client';
interface Base {id:string;revision:number;created_at:string}
export interface Building extends Base { name:string;address:string;manager:string;contact:string;notes:string;archived:boolean }
export interface Unit extends Base { condo_id:string;label:string;occupancy:keyof typeof occupancy;contact:string;archived:boolean }
export interface RequestItem extends Base { condo_id:string;unit_id:string|null;title:string;notes:string;owner_name:string;due_date:string|null;status:keyof typeof status }
export const occupancy={vacant:'Desocupada',owner:'Proprietário',rent:'Alugada',works:'Em obras'};
export const status={open:'Aberta',progress:'Em atendimento',resolved:'Resolvida'};
export type Data = {building:Building;unit:Unit;request:RequestItem};
type Entity=keyof Data;
const tables={building:'harpia_condominiums',unit:'harpia_condo_units',request:'harpia_condo_requests'} as const;
const db=(key:Entity)=>(requireSupabase() as any).from(tables[key]);
export async function list<K extends Entity>(key:K,condoId?:string):Promise<Data[K][]>{
 if(key!=='building'&&!condoId)throw new Error('Selecione um condomínio.');
 const all:Data[K][]=[];
 for(let start=0;;start+=250){
   let query=db(key).select('*').order(key==='building'?'name':key==='unit'?'label':'created_at',{ascending:key!=='request'}).order('id').range(start,start+249);
   if(condoId)query=query.eq('condo_id',condoId);
   const {error,data}=await query;
   if(error)throw new Error('Não foi possível consultar os registros. Verifique seu acesso.');
   all.push(...data);
   if(data.length<250)return all;
 }
}
export async function save<K extends Entity>(key:K,changes:Partial<Omit<Data[K],keyof Base>>,old?:Data[K]):Promise<Data[K]>{
 const command=old?db(key).update(changes).eq('id',old.id).eq('revision',old.revision):db(key).insert(changes);
 const {error,data}=await command.select('*').maybeSingle();
 if(error?.code==='23505')throw new Error('Já existe uma unidade ativa com esse identificador no condomínio.');
 if(error?.code==='42501')throw new Error('Seu perfil não tem permissão para salvar esta alteração.');
 if(error)throw new Error('Não foi possível salvar. Confira os campos e tente de novo.');
 if(!data)throw new Error('O registro foi alterado por outra pessoa. Feche, atualize a lista e confira a nova versão.');
 return data;
}