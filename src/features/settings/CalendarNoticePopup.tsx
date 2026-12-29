import { useEffect, useState } from "react";
import { useAuth } from "../../core/auth/AuthProvider";
import { requireSupabase } from "../../core/supabase/client";
import { AppLink } from "../../core/router/router";
type Flags = { tasks?: boolean; messages?: boolean };
const key = (uid: string) => "harpia:avisos:" + uid;
function read(uid: string): Record<string, Flags> {
  try { return JSON.parse(localStorage.getItem(key(uid)) || "{}") ?? {}; } catch { return {}; }
}

export function NoticeSettings({ uid, ws }: { uid: string; ws: string }) {
  const [failed,setFailed]=useState(false);
  const [flags, setFlags] = useState<Flags>(() => read(uid)[ws] ?? {});
  function toggle(field: keyof Flags, checked: boolean) {
    const map = read(uid);
    const next = { ...map[ws], [field]: checked };
    try {localStorage.setItem(key(uid), JSON.stringify({ ...map, [ws]: next }));setFailed(false)} catch { setFailed(true); return }
    setFlags(next);
    window.dispatchEvent(new Event("harpia-notices"));
  }
  return <section className="grid gap-3 rounded-xl border bg-white p-4">
    <h2 className="font-semibold">Popups neste navegador</h2>
    {(["messages","tasks"] as const).map(f => <label key={f} className="flex gap-2">
      <input type="checkbox" checked={!!flags[f]} onChange={e => toggle(f,e.target.checked)} />
      {f === "tasks" ? "Tarefa criada ou agendada para agora" : "Mensagem recebida"}
    </label>)}
    {failed&&<p role="alert">O navegador bloqueou o salvamento dos avisos.</p>}
  </section>;
}


type Notice = {title:string;leadId:string|null;task:boolean};
export function ActivityNoticePopup(){
 const auth=useAuth(), uid=auth.user?.id;
 const tasks=auth.hasPermission('calendar.view')||auth.hasPermission('calendar.manage');
 const messages=auth.hasPermission('inbox.view')||auth.hasPermission('inbox.manage');
 const [notice,setNotice]=useState<Notice[]>([]);
 useEffect(()=>{
  setNotice([]);
  if(!uid||(!tasks&&!messages))return;
  let active=true, busy=false, revision=0, after=new Date().toISOString();
  const reset=()=>{revision++;after=new Date().toISOString();setNotice([])};
  async function tick(){
   if(!uid||busy||document.hidden)return;
   const prefs=read(uid).harpia;
   if(!prefs)return;
   const until=new Date().toISOString(),v=revision;
   const db=requireSupabase();
   busy=true;
   try {
    const items:Notice[]=[];
    if(tasks&&prefs.tasks){
     const {data,error}=await db.from('calendar_items').select('title,lead_id').eq('status','open').or('assignee_id.eq.'+uid+',and(assignee_id.is.null,created_by.eq.'+uid+')')
      .or(`and(created_at.gt.${after},created_at.lte.${until}),and(start_at.gt.${after},start_at.lte.${until})`).limit(12);
     if(error)throw error;
     for(const item of data??[])items.push({title:item.title,leadId:messages?item.lead_id:null,task:true});
    }
    if(messages&&prefs.messages){
     const {data,error}=await db.from('inbox_messages').select('conversation_id').eq('direction','inbound')
      .gt('created_at',after).lte('created_at',until).limit(12);
     if(error)throw error;
     if(data?.length){
       const res=await db.from('inbox_conversations').select('lead_id').in('id',[...new Set(data.map(m=>m.conversation_id))]);
       if(res.error)throw res.error;
       for(const row of res.data??[])items.push({title:"Mensagem recebida",leadId:row.lead_id,task:false});
     }
    }
    if(active&&v===revision){after=until;if(items.length)setNotice(items)}
   }catch{/* Poll again from the same point. */}finally{busy=false}
  }
  const timer=window.setInterval(tick,15000);
  const storage=(e:StorageEvent)=>{if(!e.key||e.key===key(uid))reset()};
  window.addEventListener('harpia-notices',reset);
  window.addEventListener('storage',storage);
  return ()=>{active=false;clearInterval(timer);window.removeEventListener('harpia-notices',reset);window.removeEventListener('storage',storage)};
 },[uid,tasks,messages]);
 if(!notice.length)return null;
 return <div className="hp-agenda"><aside role="status" className="fixed right-4 bottom-24 z-[120] max-h-[50vh] max-w-xs overflow-auto rounded-xl border bg-background p-3 text-sm shadow-lg">
    <button type="button" aria-label="Fechar avisos" className="float-right ml-3" onClick={()=>setNotice([])}>×</button>
    {notice.map((n,i)=><div key={i}><AppLink href={n.leadId?"/inbox/leads/"+encodeURIComponent(n.leadId):"/calendario"} onClick={()=>setNotice([])}>{n.task ? "Tarefa · " : ""}{n.title}</AppLink></div>)}
 </aside></div>;
}
