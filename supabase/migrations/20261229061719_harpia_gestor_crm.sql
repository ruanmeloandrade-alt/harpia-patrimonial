create table public.harpia_crm_manager_rules(
 id uuid primary key default gen_random_uuid(),
 pipeline_id text not null references public.crm_pipelines(id) on delete restrict,
 name text not null check(length(btrim(name)) between 1 and 120),
 prompt text not null check(length(btrim(prompt)) between 1 and 20000),
 stage_ids text[] not null default '{}',
 allowed_actions text[] not null default '{}' check(allowed_actions <@ array['move','tag','field','bot']::text[]),
 is_default boolean not null default false,
 schedule jsonb not null check(jsonb_typeof(schedule)='object' and schedule ? 'frequency' and schedule->>'frequency' in ('manual','once','daily','weekly','monthly')),
 revision bigint not null default 1,
 updated_at timestamptz not null default now()
);
create unique index harpia_crm_manager_default on public.harpia_crm_manager_rules(is_default) where is_default;
create index harpia_crm_manager_pipeline on public.harpia_crm_manager_rules(pipeline_id);
alter table public.harpia_crm_manager_rules enable row level security;
revoke all on public.harpia_crm_manager_rules from public,anon,authenticated;
grant select on public.harpia_crm_manager_rules to authenticated;
grant insert (pipeline_id,name,prompt,stage_ids,allowed_actions,is_default,schedule),
 update (name,prompt,stage_ids,allowed_actions,is_default,schedule) on public.harpia_crm_manager_rules to authenticated;
create policy manager_read on public.harpia_crm_manager_rules for select to authenticated
 using (private.user_has_permission((select auth.uid()),'crm.manage'));
create policy manager_create on public.harpia_crm_manager_rules for insert to authenticated
 with check (private.user_has_permission((select auth.uid()),'crm.manage'));
create policy manager_edit on public.harpia_crm_manager_rules for update to authenticated
 using (private.user_has_permission((select auth.uid()),'crm.manage'))
 with check (private.user_has_permission((select auth.uid()),'crm.manage'));
create function private.harpia_manager_stages() returns trigger language plpgsql set search_path='' as $validate$
begin
 if exists(select from unnest(new.stage_ids) x where not exists(select from public.crm_pipeline_stages s where s.id=x and s.pipeline_id=new.pipeline_id)) then
   raise exception 'Selecione apenas etapas do funil escolhido';
 end if;
 if tg_op='UPDATE' then new.revision:=old.revision+1; end if;
 new.updated_at:=clock_timestamp();
 return new;
end
$validate$;
revoke all on function private.harpia_manager_stages() from public,anon,authenticated;
create trigger harpia_manager_stages before insert or update on public.harpia_crm_manager_rules
for each row execute function private.harpia_manager_stages();
