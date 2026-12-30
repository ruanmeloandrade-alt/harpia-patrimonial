import {useEffect,useMemo,useState} from 'react';
import {requireSupabase} from '../../core/supabase/client';
import {usePlatformRuntime} from '../../app/PlatformRuntime';
import {useAuth} from '../../core/auth/AuthProvider';
import type {CrmState} from './domain';
import {companyFields,threadFacts,indexProducts,type Flag,type ProductLink,type AudienceFacts} from './audienceFacts';

async function readPages<T>(table:'crm_lead_products'|'harpia_inbox_status',fields:string,sort:string){
 const list:T[]=[];
 for(let i=0;;i+=250){
   let query=(requireSupabase() as any).from(table).select(fields).order(sort);
   if(table==='crm_lead_products')query=query.order('catalog_item_id').order('relationship');
   const {data,error}=await query.range(i,i+249);
   if(error||!data)throw Error('Não foi possível conferir os vínculos.');
   list.push(...data);
   if(data.length<250)return list;
 }
}
export function useAudienceFacts(state:CrmState,canInbox:boolean){
 const {inboxService,operationalRevision}=usePlatformRuntime();
 const uid=useAuth().user?.id;
 const [reload,refresh]=useState(0);
 const [data,setData]=useState<{owner:string;products?:ProductLink[];flags?:Flag[]}>();
 useEffect(()=>{
   let active=true;
   if(!uid)return;
   setData(undefined);
   void Promise.all([
     readPages<ProductLink>('crm_lead_products','lead_id,catalog_item_id,relationship','lead_id').catch(()=>undefined),
     canInbox&&inboxService?readPages<Flag>('harpia_inbox_status','conversation_id,closed_at','conversation_id').catch(()=>undefined):undefined
   ]).then(([products,flags])=>{if(active)setData({owner:uid,products,flags});});
   return ()=>{active=false};
 },[canInbox,inboxService,operationalRevision,uid,reload]);
 const facts=useMemo<AudienceFacts>(()=>{
   const rows=data&&data.owner===uid?data:undefined;
   return {companyFields:companyFields(state),products:rows?.products?indexProducts(rows.products):undefined,
     threads:canInbox&&rows?.flags&&inboxService?threadFacts(inboxService.snapshot(),rows.flags):undefined};
 },[data,uid,canInbox,inboxService,state]);
 return {facts,retry:()=>refresh(n=>n+1)};
}
