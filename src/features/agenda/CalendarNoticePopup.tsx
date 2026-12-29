import {useEffect, useState} from "react";
import {requireSupabase} from "../../core/supabase/client";
import {AppLink} from "../../core/router/router";

interface Reminder {
  id: string;
  title: string;
  start_at: string;
  hp_reminder_minutes: number;
}

// Preserve the CRM notice behavior without using another workspace's task queue.
export function CalendarNoticePopup({userId}:{userId:string}) {
  const [notice,setNotice]=useState<Reminder[]>([]);
  useEffect(()=>{
    let active=true, busy=false;
    let dismissed=new Set<string>();
    const key='harpia:agenda:avisos:'+userId;
    try {dismissed=new Set(JSON.parse(sessionStorage.getItem(key)??"[]"));} catch { /* private browsing */ }
    async function tick(){
      if (busy || document.hidden || !active) return;
      busy=true;
      try {
        const now=Date.now();
        const {data,error}=await (requireSupabase() as any).from('calendar_items')
          .select('id,title,start_at,hp_reminder_minutes').eq('status','open')
          .or('assignee_id.eq.'+userId+',and(assignee_id.is.null,created_by.eq.'+userId+')')
          .gt('hp_reminder_minutes',0).gt('start_at',new Date(now).toISOString())
          .lte('start_at',new Date(now+7*86400000).toISOString()).order('start_at');
        if (!active || error || !data) return;
        const records:Reminder[]=data;
        const due=records.filter(r=>Date.parse(r.start_at)-60000*r.hp_reminder_minutes<=now);
        const ids=new Set(due.map(r=>r.id+'@'+r.start_at));
        dismissed=new Set([...dismissed].filter(id=>ids.has(id)));
        const pending=due.filter(r=>!dismissed.has(r.id+'@'+r.start_at));
        if (pending.length) {
          setNotice(prev=>[...prev.filter(r=>ids.has(r.id+'@'+r.start_at)),...pending]);
          for (const id of ids) dismissed.add(id);
          try {sessionStorage.setItem(key,JSON.stringify([...dismissed]));} catch { /* in-memory fallback */ }
        } else setNotice(prev=>prev.length ? prev.filter(r=>ids.has(r.id+'@'+r.start_at)):prev);
      } finally {busy=false;}
    }
    void tick();
    const timer=window.setInterval(tick,15000);
    document.addEventListener('visibilitychange',tick);
    return ()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',tick)};
  },[userId]);
  if (!notice.length) return null;
  return <aside role="status" className="hp-reminder">
    <button type="button" aria-label="Fechar avisos" onClick={()=>setNotice([])}>×</button>
    {notice.map(n=><AppLink key={n.id} href="/interno/calendario" onClick={()=>setNotice([])}>
      <strong>{new Date(n.start_at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}</strong> {n.title}
    </AppLink>)}
  </aside>;
}
