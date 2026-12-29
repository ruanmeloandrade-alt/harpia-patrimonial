-- Preserve a conversation's original account. Do not silently reroute a message
-- when another number has a fresher heartbeat or the bound session is down.
CREATE OR REPLACE FUNCTION public.admin_prepare_whatsapp_conversation(p_conversation_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_lead_id text;
  v_phone text;
  v_thread_id text;
  v_state jsonb;
  v_channel_account_id uuid;
  v_bound_account uuid;
  v_healthy_accounts uuid[];
  v_existing_conversation_id text;
begin
  if coalesce((nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role'), '') <> 'service_role' then
    raise exception 'service_role required';
  end if;

  if nullif(btrim(coalesce(p_conversation_id, '')), '') is null then
    raise exception 'conversation_id required';
  end if;

  select c.lead_id,c.channel_account_id
    into v_lead_id,v_bound_account
  from public.inbox_conversations c
  where c.id = p_conversation_id and c.channel='whatsapp'
  for update;

  if v_lead_id is null then
    raise exception 'conversation not found';
  end if;

  select regexp_replace(coalesce(l.whatsapp, ''), '[^0-9]', '', 'g')
    into v_phone
  from public.crm_leads l
  where l.id = v_lead_id
  limit 1;

  if nullif(v_phone, '') is null then
    select s.state
      into v_state
    from public.platform_module_state s
    where s.module = 'crm';

    select regexp_replace(coalesce(lead->>'whatsapp', ''), '[^0-9]', '', 'g')
      into v_phone
    from jsonb_array_elements(coalesce(v_state->'leads', '[]'::jsonb)) lead
    where lead->>'id' = v_lead_id
    limit 1;
  end if;

  if nullif(v_phone, '') is null or length(v_phone) < 8 then
    raise exception 'lead has no valid whatsapp';
  end if;

  v_thread_id := v_phone || '@s.whatsapp.net';

  select c.id
    into v_existing_conversation_id
  from public.inbox_conversations c
  where c.provider = 'whatsapp_web'
    and c.external_thread_id = v_thread_id
    and c.id <> p_conversation_id
  limit 1;

  if v_existing_conversation_id is not null then
    raise exception 'phone already linked to another conversation';
  end if;

  select array_agg(a.id)
    into v_healthy_accounts
  from public.inbox_channel_accounts a
  join public.integration_connections i on i.id=a.connection_id
  where a.provider='whatsapp_web' and a.channel='whatsapp'
    and i.provider='whatsapp' and nullif(btrim(i.external_account_id),'') is not null
    and a.status='connected' and i.status='connected'
    and a.last_heartbeat_at >= now() - interval '120 seconds'
    and i.last_health_at >= now() - interval '120 seconds'
    and (v_bound_account is null or a.id=v_bound_account);

  if coalesce(cardinality(v_healthy_accounts),0)=0 then
    raise exception 'whatsapp connector is not healthy';
  end if;
  if cardinality(v_healthy_accounts)>1 then
    raise exception 'multiple active whatsapp accounts, select the source account';
  end if;
  v_channel_account_id:=v_healthy_accounts[1];

  update public.inbox_conversations
  set channel = 'whatsapp',
      provider = 'whatsapp_web',
      channel_account_id = v_channel_account_id,
      external_thread_id = v_thread_id,
      transport_status = 'connected',
      updated_at = now()
  where id = p_conversation_id;

  return jsonb_build_object(
    'conversationId', p_conversation_id,
    'leadId', v_lead_id,
    'threadId', v_thread_id,
    'phone', v_phone
  );
end;
$function$;
REVOKE ALL ON FUNCTION public.admin_prepare_whatsapp_conversation(text) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_prepare_whatsapp_conversation(text) TO service_role;
