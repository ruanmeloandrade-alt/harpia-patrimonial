-- Store criteria, never a duplicate contact list or a messaging authorization.
create table public.harpia_audiences (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120),
  filters jsonb not null check (jsonb_typeof(filters)='object' and octet_length(filters::text)<=12000),
  revision bigint not null default 1,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.harpia_audiences enable row level security;
revoke all on public.harpia_audiences from public, anon, authenticated;
grant select on public.harpia_audiences to authenticated;
grant insert(name,filters), update(name,filters,archived) on public.harpia_audiences to authenticated;
create unique index harpia_audiences_unique_name on public.harpia_audiences(lower(btrim(name))) where not archived;
create function private.harpia_audience_revision() returns trigger language plpgsql set search_path='' as $body$
begin
  new.revision:=old.revision+1;
  new.updated_at:=clock_timestamp();
  return new;
end
$body$;
revoke all on function private.harpia_audience_revision() from public, anon, authenticated;
create trigger harpia_audiences_revision before update on public.harpia_audiences
for each row execute function private.harpia_audience_revision();
create policy harpia_audiences_read on public.harpia_audiences for select to authenticated
 using (private.user_has_permission((select auth.uid()), 'crm.view') or private.user_has_permission((select auth.uid()), 'crm.manage'));
create policy harpia_audiences_insert on public.harpia_audiences for insert to authenticated
 with check (private.user_has_permission((select auth.uid()), 'crm.manage'));
create policy harpia_audiences_update on public.harpia_audiences for update to authenticated
 using (private.user_has_permission((select auth.uid()), 'crm.manage'))
 with check (private.user_has_permission((select auth.uid()), 'crm.manage'));
