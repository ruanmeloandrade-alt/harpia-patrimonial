-- Revert only the authoring model. Account deactivation, backup, assignment
-- and the inactive-profile guard remain in place until independently reviewed.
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
) grants where exists (select 1 from public.user_profiles p
              where p.id=(select auth.uid()) and p.account_type='internal' and p.is_active);

alter policy tutorial_author on public.harpia_tutorial_modules
  with check (private.user_has_permission((select auth.uid()), 'settings.manage'));
alter policy tutorial_edit on public.harpia_tutorial_modules
  using (private.user_has_permission((select auth.uid()), 'settings.manage'))
  with check (private.user_has_permission((select auth.uid()), 'settings.manage'));
alter policy tutorial_author on public.harpia_tutorial_lessons
  with check (private.user_has_permission((select auth.uid()), 'settings.manage'));
alter policy tutorial_edit on public.harpia_tutorial_lessons
  using (private.user_has_permission((select auth.uid()), 'settings.manage'))
  with check (private.user_has_permission((select auth.uid()), 'settings.manage'));
drop function if exists private.is_harpia_superadmin();
notify pgrst, 'reload schema';
