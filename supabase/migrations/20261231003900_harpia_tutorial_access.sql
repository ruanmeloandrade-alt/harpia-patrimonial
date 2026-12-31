-- Preserve existing roles, profiles and permissions. Only the project's
-- designated superadmin can author tutorials. Ordinary admins retain read access.
create table if not exists private.harpia_superadmin (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null unique references public.user_profiles(id) on delete restrict
);
alter table private.harpia_superadmin enable row level security;
revoke all on table private.harpia_superadmin from public, anon, authenticated, service_role;

-- Limited, access-only snapshot. No addresses, password material or session data.
create table if not exists private.harpia_access_snapshot_20261231 (
  profile_id uuid primary key,
  was_active boolean not null,
  group_ids uuid[] not null,
  disposition text not null check (disposition in ('superadmin','admin','disable')),
  captured_at timestamptz not null default now()
);
alter table private.harpia_access_snapshot_20261231 enable row level security;
revoke all on table private.harpia_access_snapshot_20261231 from public, anon, authenticated, service_role;

create or replace function private.is_harpia_superadmin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from private.harpia_superadmin h
    join public.user_profiles p on p.id=h.user_id
    where p.id=(select auth.uid()) and p.account_type='internal' and p.is_active
      and private.user_has_permission(p.id,'settings.manage')
  );
$$;
revoke all on function private.is_harpia_superadmin() from public, anon, authenticated;
grant execute on function private.is_harpia_superadmin() to authenticated;

-- Keep the invoker's RLS and the existing override precedence. Even if a user
-- has a cached Auth session, an inactive profile receives no application grants.
create or replace view public.current_user_permissions with (security_invoker=true) as
select grants.permission_key from (
WITH group_allow AS (
         SELECT p.key AS permission_key
           FROM public.user_group_memberships ug
             JOIN public.permission_groups g ON g.id = ug.group_id AND g.is_active = true
             JOIN public.group_permissions gp ON gp.group_id = ug.group_id AND gp.effect = 'allow'::public.permission_effect
             JOIN public.permissions p ON p.id = gp.permission_id
          WHERE ug.user_id = (( SELECT auth.uid() AS uid))
        ), direct_allow AS (
         SELECT p.key AS permission_key
           FROM public.user_permission_overrides uo
             JOIN public.permissions p ON p.id = uo.permission_id
          WHERE uo.user_id = (( SELECT auth.uid() AS uid)) AND uo.effect = 'allow'::public.permission_effect
        ), direct_deny AS (
         SELECT p.key AS permission_key
           FROM public.user_permission_overrides uo
             JOIN public.permissions p ON p.id = uo.permission_id
          WHERE uo.user_id = (( SELECT auth.uid() AS uid)) AND uo.effect = 'deny'::public.permission_effect
        )
 SELECT permission_key
   FROM ( SELECT group_allow.permission_key
           FROM group_allow
        UNION
         SELECT direct_allow.permission_key
           FROM direct_allow) allowed
  WHERE NOT (EXISTS ( SELECT 1
           FROM direct_deny denied
          WHERE denied.permission_key = allowed.permission_key))
) grants where grants.permission_key <> 'tutorials.manage'
  and exists (select 1 from public.user_profiles p
              where p.id=(select auth.uid()) and p.account_type='internal' and p.is_active)
union
select 'tutorials.manage'::text where (select private.is_harpia_superadmin());

alter policy tutorial_author on public.harpia_tutorial_modules
  with check ((select private.is_harpia_superadmin()));
alter policy tutorial_edit on public.harpia_tutorial_modules
  using ((select private.is_harpia_superadmin())) with check ((select private.is_harpia_superadmin()));
alter policy tutorial_author on public.harpia_tutorial_lessons
  with check ((select private.is_harpia_superadmin()));
alter policy tutorial_edit on public.harpia_tutorial_lessons
  using ((select private.is_harpia_superadmin())) with check ((select private.is_harpia_superadmin()));
notify pgrst, 'reload schema';
