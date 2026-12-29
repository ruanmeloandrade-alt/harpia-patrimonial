import {requireSupabase} from '../../core/supabase/client';
import {loadGoogleCalendarConnection, requestGoogleCalendarSync} from '../calendar/repository';
import type {CalendarEventRow} from './events';
import type {NewEventPayload} from './CalendarWorkspace';

function link(s:unknown) {
  if(typeof s!=='string' || !s.trim()) return null;
  try {const url = new URL(s); return url.protocol==='https:'?url.href:null;}catch{return null;}
}
export async function getEvents(from:string,to:string,leads:{id:string;name:string}[]){
  const db=requireSupabase() as any;
  const {data,error}=await db.from('calendar_items').select('*').lt('start_at',to).gt('end_at',from).order('start_at');
  if(error)throw new Error('Não foi possível consultar a agenda. Tente novamente.');
  const events:CalendarEventRow[]=(data??[]).map((r:any):CalendarEventRow=>({
    id:r.id,title:r.title,description:r.description,kind:r.hp_event_kind??(r.kind==='meeting'?'reuniao':'tarefa'),
    leadId:r.lead_id,leadName:leads.find(l=>l.id===r.lead_id)?.name??null,
    status:r.status==='cancelled'?'cancelada':r.status==='completed'?'concluida':'pendente',
    start:r.start_at,end:r.end_at,source:r.source==='google'?'google':r.source==='manual'?'manual':'crm',
    meetingUrl:link(r.hp_meeting_url)||link(r.google_meet_url),externalUrl:link(r.google_html_link),location:r.location,
    participants:(r.guest_emails??[]).map((email:string)=>({email})),reminderMinutes:r.hp_reminder_minutes??null,
    googleSyncStatus:r.google_sync_status==='not_requested'?'off':r.google_sync_status==='not_connected'?'error':r.google_sync_status
  }));
  const plans=await requireSupabase().from('harpia_post_plans').select('*').eq('archived',false).gte('start_at',from).lt('start_at',to).order('start_at');
  if(!plans.error){
   for(const plan of plans.data){
    events.push({id:'editorial:'+plan.id,title:'Post · '+plan.channels.join(' e '),kind:'evento',description:[plan.caption,'Planejamento interno. Publicação automática desativada.'].filter(Boolean).join('\n'),
     start:plan.start_at,end:new Date(Date.parse(plan.start_at)+1800000).toISOString(),leadId:null,leadName:null,status:'pendente',source:'manual',externalUrl:null,location:null,meetingUrl:null,participants:[],reminderMinutes:null,googleSyncStatus:'off',
     post:{author:plan.created_by,plan:plan.id,media:plan.media}});
   }
   events.sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));
  }
  return {events,plansFailed:!!plans.error};
}
export async function addEvent(p:NewEventPayload,leadId?:string,assignee?:{id:string;name:string}){
  if(!p.title.trim()||!(Date.parse(p.endAt)>Date.parse(p.startAt)))throw new Error('Confira o título e o horário do compromisso.');
  if(p.meetingUrl?.trim()&&!link(p.meetingUrl))throw new Error('Use um link de reunião HTTPS válido.');
  if(p.syncGoogle){
    const conn=await loadGoogleCalendarConnection().catch(()=>null);
    if(conn?.status!=='connected')throw new Error('O Google Agenda não está conectado. Desmarque a sincronização para salvar somente na Hárpia.');
  }
  const {data,error}=await (requireSupabase() as any).from('calendar_items').insert({
    kind:p.kind==='tarefa'?'task':'meeting',hp_event_kind:p.kind,hp_meeting_url:link(p.meetingUrl),
    hp_reminder_minutes:p.reminderMinutes??null,description:p.description?.trim()||'',title:p.title.trim(),
    start_at:p.startAt,end_at:p.endAt,source:'manual',status:'open',location:p.location?.trim()||null,
    guest_emails:p.participants?.map(x=>x.email)??[],lead_id:leadId??null,
    assignee_id:assignee?.id??null,assignee_label:assignee?.name??null,
    sync_to_google:!!p.syncGoogle,google_sync_status:p.syncGoogle?'pending':'not_requested'
  }).select('id').single();
  if(error || !data)throw new Error('Não foi possível criar o compromisso. Verifique o acesso e os dados.');
  if(p.syncGoogle)try {await requestGoogleCalendarSync(data.id);}catch{return {googleSyncStatus:'error',googleSyncError:'Compromisso salvo na Hárpia. A sincronização com o Google Agenda falhou.'};}
  return {googleSyncStatus:p.syncGoogle?'pending':'off',googleSyncError:''};
}
export async function removeEvent(id:string) {
 if(id.startsWith('editorial:')){
  const {error}=await requireSupabase().from('harpia_post_plans').update({archived:true}).eq('id',id.slice(10)).select('id').single();
  if(error)throw Error('O planejamento não foi arquivado.');
  return;
 }
 const {data,error}=await (requireSupabase() as any).from('calendar_items').delete().eq('id',id).select('id').single();
 if(error||!data)throw new Error('O compromisso não foi excluído.');
}
