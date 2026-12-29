import {requireSupabase} from '../../core/supabase/client';
import type {Database} from '../../core/supabase/database.types';
import {SupabaseWhatsAppTransport} from '../../app/integrations/supabaseWhatsAppTransport';
import {campaignStep,type Result} from './campaignSteps';
import {manualContactPhone} from './manualContactPhone';
import {available,readOrigins} from '../inbox/OriginPicker';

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

export async function deliver(row:Campaign,index:number,stop:()=>boolean):Promise<Result>{
 const db=requireSupabase(), leadId=row.recipient_ids[index];
 const [lead,origins,threads]=await Promise.all([
    db.from('crm_leads').select('name,email,whatsapp,updated_at').eq('id',leadId).single(),
    readOrigins(),
    db.from('inbox_conversations').select('id,channel_account_id,external_thread_id').eq('channel','whatsapp').eq('lead_id',leadId).limit(2)
 ]);
 if(lead.error||threads.error||!lead.data||!threads.data)throw Error('Consulta incompleta.');
 if(Date.parse(lead.data.updated_at)>Date.parse(row.created_at)||threads.data.length>1)return 'skipped';
 const phone=manualContactPhone(lead.data.whatsapp);
 if(!phone)return 'skipped';
 const {text}=campaignStep(row,index,lead.data);
 const thread=threads.data[0];
 const account=thread?.channel_account_id||row.channel_id;
 if(!origins.some(item=>item.id===account&&available(item))||stop())return 'skipped';
 if(thread?.external_thread_id&&thread.external_thread_id!==phone.slice(1)+'@s.whatsapp.net')return 'skipped';
 const chat=thread?.id||'campaign-chat-'+crypto.randomUUID();
 if(!thread){
   const {error}=await db.from('inbox_conversations').insert({id:chat,lead_id:leadId,channel:'whatsapp',provider:'whatsapp_web',channel_account_id:account});
   if(error)return 'skipped';
 }else if(!thread.channel_account_id){
   const {error}=await db.from('inbox_conversations').update({channel_account_id:account}).eq('id',chat).is('channel_account_id',null).select('id').single();
   if(error)return 'skipped';
 }
 if(stop())return 'skipped';
 // Persist the pending Inbox message before the one permitted transport attempt.
 const id='campaign-'+row.id+'-'+index;
 const pending=await db.from('inbox_messages').insert({id,conversation_id:chat,provider:'whatsapp_web',direction:'outbound',type:'text',text_content:text,delivery_status:'pending'});
 if(pending.error)return 'review';
 if(stop())return 'review';
 const reply=await new SupabaseWhatsAppTransport().send({conversationId:chat,type:'text',text});
 const sentAt=reply.sentAt||new Date().toISOString();
 const saved=await db.from('inbox_messages').update({delivery_status:'sent',external_message_id:reply.externalMessageId,updated_at:sentAt}).eq('id',id).select('id').single();
 if(saved.error)return 'review';
 const changed=await db.from('inbox_conversations').update({last_message_at:sentAt,updated_at:sentAt,transport_status:'connected'}).eq('id',chat).select('id').single();
 return changed.error?'review':'sent';
}
