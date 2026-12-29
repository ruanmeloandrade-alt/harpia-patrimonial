import {useEffect,useState} from 'react';
import {requireSupabase} from '../../core/supabase/client';
import {useAuth} from '../../core/auth/AuthProvider';
import type {InboxConversation,InboxMessage} from './domain';

type Status={conversation_id:string;closed_at:string|null;labels:string[]};
type Seen={conversation_id:string;last_read_at:string};
export function useInboxLists(index:{byThread:Map<string,InboxMessage[]>}){
 const {user}=useAuth();
 const [flags,setFlags]=useState<Map<string,Status>>(new Map());
 const [read,setRead]=useState<Map<string,Seen>>(new Map());
 const [revision,refresh]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [ready,setReady]=useState(false);
 const storeKey='harpia:inbox:favoritas:'+user?.id;
 const [favorites,saveFavorites]=useState<string[]>([]);
 useEffect(()=>{
   try{const rows=JSON.parse(localStorage.getItem(storeKey)||'[]');
     saveFavorites(Array.isArray(rows)?rows.filter(x=>typeof x==='string'):[]);
   }catch{saveFavorites([])}
 },[storeKey]);
 function favorite(id:string){return favorites.includes(id)}
 function toggleFavorite(id:string){
   if(!user?.id)return;
   const next=favorite(id)?favorites.filter(x=>x!==id):[...favorites,id];
   try{localStorage.setItem(storeKey,JSON.stringify(next));saveFavorites(next)}
   catch{setError('O navegador não conseguiu salvar a preferência.')}
 }
 const [tab,setTab]=useState('Todos'),[tag,setTag]=useState('');
 useEffect(()=>{
  if(!user?.id)return;
  const uid=user.id;
  let active=true;
  const db=requireSupabase();
  async function sync(){
   const f=new Map<string,Status>(),r=new Map<string,Seen>();
   try{
    for(let i=0;;i+=250){
     const [status,reads]=await Promise.all([
      db.from('harpia_inbox_status').select('*').order('conversation_id').range(i,i+249),
      db.from('harpia_inbox_reads').select('conversation_id,last_read_at').eq('user_id',uid).order('conversation_id').range(i,i+249)
     ]);
     if(!active)return;
     if(!status.data||!reads.data)throw Error();
     for(const row of status.data)f.set(row.conversation_id,row);
     for(const row of reads.data)r.set(row.conversation_id,row);
     if(status.data.length<250&&reads.data.length<250)break
    }
    if(active){setFlags(f);setRead(r);setReady(true);setError('')}
   }catch{if(active){setReady(false);setError('Não foi possível consultar as etiquetas e o estado das conversas.')}}
  }
  void sync();
  const timer=setInterval(sync,60000);
  return ()=>{active=false;clearInterval(timer)};
 },[revision,user?.id]);
 function info(c:InboxConversation){
  const thread=index.byThread.get(c.id)||[];
  const last=[...thread].reverse().find(m=>m.type!=='internal_note'&&m.deliveryStatus!=='failed'&&m.deliveryStatus!=='pending');
  const seen=read.get(c.id)?.last_read_at;
  const flag=flags.get(c.id);
  const unread=thread.filter(m=>m.direction==='inbound'&&m.type!=='internal_note'&&(!seen||Date.parse(m.createdAt)>Date.parse(seen))).length;
  const closed=!!flag?.closed_at&&(!last||Date.parse(flag.closed_at)>=Date.parse(last.createdAt));
  const waiting=last?.direction==='outbound';
  const labels=flag?.labels||[];
  return {closed,unread,waiting,labels,visible:(closed===(tab==='Fechados'))&&(!tag||labels.includes(tag))&&(tab!=='Não lidas'||unread>0)&&(tab!=='Abertos'||!waiting)&&(tab!=='Etiquetas'||labels.length>0)&&(tab!=='Favoritas'||favorite(c.id))&&(tab!=='Aguardando'||waiting)};
 }
 async function mark(id:string){
  if(!user?.id||!ready)return;
  const last=[...index.byThread.get(id)||[]].reverse().find(m=>m.direction==='inbound'&&m.type!=='internal_note');
  if(!last)return;
  const prev=read.get(id)?.last_read_at;
  if(prev&&Date.parse(prev)>=Date.parse(last.createdAt))return;
  const item={conversation_id:id,user_id:user.id,last_read_at:last.createdAt};
  const {error}=await requireSupabase().from('harpia_inbox_reads').upsert(item,{onConflict:'user_id,conversation_id'});
  if(!error)setRead(m=>new Map(m).set(id,item));else setError('Não foi possível atualizar a leitura.');
 }
 async function change(ids:string[],labels?:string[],closing=tab!=='Fechados'){
  if(!ids.length||busy||!ready)return false;
  setBusy(true);setError('');
  try{
   const changes=ids.map(conversation_id=>labels?{conversation_id,labels}:{conversation_id,closed_at:closing?new Date().toISOString():null});
   const {data,error}=await requireSupabase().from('harpia_inbox_status').upsert(changes,{onConflict:'conversation_id',defaultToNull:false}).select('*');
   if(error||data?.length!==ids.length)throw Error();
   setFlags(m=>{const next=new Map(m);for(const row of data)next.set(row.conversation_id,row);return next});
   return true
  }catch{setError('Não foi possível confirmar a atualização. Recarregue a lista.');return false}finally{setBusy(false)}
 }
 return {favorite,toggleFavorite,info,mark,change,tab,setTab,tag,setTag,busy:busy||!ready,error,retry:()=>refresh(n=>n+1),labels:[...new Set([...flags.values()].flatMap(s=>s.labels))].sort()};
}
