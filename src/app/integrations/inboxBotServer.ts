import {requireSupabase} from '../../core/supabase/client';
import type {InboxAutomationPort,InboxAutomationStatusContext} from '../../features/crm/contracts';

export function inboxBotServer(other:InboxAutomationPort):InboxAutomationPort{
  const busy=new Set<string>();
  async function command(action:'start_salesbot'|'pause_salesbot',input:InboxAutomationStatusContext){
    const chat=input.conversationId;
    if(!chat||!input.leadId)throw Error('Selecione uma conversa com lead.');
    if(busy.has(chat))throw Error('O servidor já está processando uma ação para esta conversa.');
    busy.add(chat);
    try{
      const {data,error}=await requireSupabase().functions.invoke('inbox-runtime-action',{
        body:{action,id:input.botId,leadId:input.leadId,conversationId:chat}
      });
      if(error)throw Error('Ação sem confirmação. Confira o histórico e as permissões de Inbox e Salesbot.');
      if(data?.status!=='accepted')throw Error(data?.reason||'O servidor recusou a operação.');
      if(action==='pause_salesbot'&&!data.data?.affected)throw Error('Nenhuma execução ativa nesta conversa.');
    }finally{busy.delete(chat)}
  }
  return {
    ...other,
    startSalesBot:input=>command('start_salesbot',input),
    pauseSalesBot:input=>command('pause_salesbot',input),
    async getStatus(input){
      const state=await other.getStatus(input);
      if(!input.conversationId)return state;
      const {data,error}=await requireSupabase().from('f05_shared_storage').select('value')
        .eq('storage_key','harpia:f05:salesbot-executions').maybeSingle();
      if(error||!Array.isArray(data?.value))return state;
      const current=data.value.find(item=>item&&typeof item==="object"&&!Array.isArray(item)&&item.leadId===input.leadId&&
        item.conversationId===input.conversationId&&item.serverManaged&&
        (item.status==='running'||(item.status==='paused'&&item.resumeAt)));
      return current?{...state,salesBot:'running' as const}:state;
    }
  };
}
