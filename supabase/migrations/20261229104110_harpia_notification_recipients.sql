CREATE OR REPLACE FUNCTION private.notify_internal_users(p_kind text, p_title text, p_body text, p_href text, p_permission text, p_payload jsonb DEFAULT '{}'::jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  insert into public.user_notifications(user_id, kind, title, body, href, payload)
  select
    p.id,
    p_kind,
    p_title,
    case p_kind when 'integration_failure' then 'Confira os detalhes na área de integrações.'
      when 'new_message' then 'Nova mensagem recebida no Inbox.' else p_body end,
    p_href,
    coalesce(p_payload, '{}'::jsonb)
  from public.user_profiles p
  left join public.user_preferences pref on pref.user_id = p.id
  where p.account_type = 'internal'
    and p.is_active = true
    and (
      p_permission is null
      or (
        -- Esta rotina privada é usada por gatilhos, inclusive sem sessão de navegador.
        -- A permissão pertence ao destinatário ativo. Não alterar o helper de RLS do usuário atual.
        not exists (
          select 1 from public.user_permission_overrides uo
          join public.permissions perm on perm.id = uo.permission_id
          where uo.user_id=p.id and perm.key=p_permission and uo.effect='deny'
        ) and (
          exists (
            select 1 from public.user_permission_overrides uo
            join public.permissions perm on perm.id = uo.permission_id
            where uo.user_id=p.id and perm.key=p_permission and uo.effect='allow'
          ) or exists (
            select 1 from public.user_group_memberships ug
            join public.permission_groups g on g.id=ug.group_id and g.is_active
            join public.group_permissions gp on gp.group_id=ug.group_id and gp.effect='allow'
            join public.permissions perm on perm.id=gp.permission_id
            where ug.user_id=p.id and perm.key=p_permission
          )
        )
      )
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
