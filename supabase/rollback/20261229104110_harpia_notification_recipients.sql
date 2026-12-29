CREATE OR REPLACE FUNCTION private.notify_internal_users(p_kind text, p_title text, p_body text, p_href text, p_permission text, p_payload jsonb DEFAULT '{}'::jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
begin
  insert into public.user_notifications(user_id, kind, title, body, href, payload)
  select
    p.id,
    p_kind,
    p_title,
    p_body,
    p_href,
    coalesce(p_payload, '{}'::jsonb)
  from public.user_profiles p
  left join public.user_preferences pref on pref.user_id = p.id
  where p.account_type = 'internal'
    and p.is_active = true
    and (
      p_permission is null
      or private.user_has_permission(p.id, p_permission)
    )
    and case p_kind
      when 'new_lead' then coalesce(pref.notify_new_lead, true)
      when 'new_message' then coalesce(pref.notify_new_message, true)
      when 'task_due' then coalesce(pref.notify_task_due, true)
      when 'automation_failure' then coalesce(pref.notify_automation_failure, true)
      when 'integration_failure' then coalesce(pref.notify_integration_failure, true)
      else true
    end;
end;
$function$;
