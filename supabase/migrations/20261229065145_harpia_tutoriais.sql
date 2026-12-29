create table public.harpia_tutorial_modules(
 id uuid primary key default gen_random_uuid(),
 title text not null check(length(btrim(title)) between 1 and 200),
 position integer not null check(position between 0 and 1000000),
 archived boolean not null default false
);
create table public.harpia_tutorial_lessons(
 id uuid primary key default gen_random_uuid(),
 module_id uuid not null references public.harpia_tutorial_modules(id) on delete restrict,
 title text not null check(length(btrim(title)) between 1 and 200),
 position integer not null check(position between 0 and 1000000),
 video_id text not null check(video_id~'^[A-Za-z0-9_-]{11}$'),
 archived boolean not null default false
);
create index hp_lesson_module on public.harpia_tutorial_lessons(module_id,position);
alter table public.harpia_tutorial_modules enable row level security;
revoke all on public.harpia_tutorial_modules from public,anon,authenticated;
grant select,insert,update on public.harpia_tutorial_modules to authenticated;
create policy tutorial_read on public.harpia_tutorial_modules for select to authenticated using (exists(select 1 from public.user_profiles where id=(select auth.uid()) and account_type='internal' and is_active));
create policy tutorial_author on public.harpia_tutorial_modules for insert to authenticated with check(private.user_has_permission((select auth.uid()),'settings.manage'));
create policy tutorial_edit on public.harpia_tutorial_modules for update to authenticated using(private.user_has_permission((select auth.uid()),'settings.manage')) with check(private.user_has_permission((select auth.uid()),'settings.manage'));
alter table public.harpia_tutorial_lessons enable row level security;
revoke all on public.harpia_tutorial_lessons from public,anon,authenticated;
grant select,insert,update on public.harpia_tutorial_lessons to authenticated;
create policy tutorial_read on public.harpia_tutorial_lessons for select to authenticated using (exists(select 1 from public.user_profiles where id=(select auth.uid()) and account_type='internal' and is_active));
create policy tutorial_author on public.harpia_tutorial_lessons for insert to authenticated with check(private.user_has_permission((select auth.uid()),'settings.manage'));
create policy tutorial_edit on public.harpia_tutorial_lessons for update to authenticated using(private.user_has_permission((select auth.uid()),'settings.manage')) with check(private.user_has_permission((select auth.uid()),'settings.manage'));
