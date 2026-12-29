-- Additive change. A frontend rollback keeps these records intact.
alter table public.calendar_items
  add column hp_event_kind text check (hp_event_kind in ('tarefa','reuniao','evento')),
  add column hp_meeting_url text check (hp_meeting_url ~ '^https://[^[:space:]]+$' and length(hp_meeting_url) <= 2048),
  add column hp_reminder_minutes integer check (hp_reminder_minutes between 0 and 10080);

insert into public.permissions(id,key,label,module,description,created_at) values
(gen_random_uuid(),'condominiums.view','Consultar condomínios','condominiums','Consultar unidades e ocorrências.',now()),
(gen_random_uuid(),'condominiums.manage','Gerenciar condomínios','condominiums','Cadastrar e atualizar condomínios, unidades e ocorrências.',now());

insert into public.group_permissions(group_id,permission_id,effect,created_at)
select g.id,p.id,'allow',now() from public.permission_groups g cross join public.permissions p
where g.is_active and g.name='Administrador' and p.key in ('condominiums.view','condominiums.manage');

create table public.harpia_condominiums(
  id uuid primary key default gen_random_uuid(),
  name text not null check(length(btrim(name)) between 1 and 180),
  address text not null check(length(btrim(address)) between 1 and 350),
  manager text not null default '' check(length(manager)<=150),
  contact text not null default '' check(length(contact)<=160),
  notes text not null default '' check(length(notes)<=3000),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  revision bigint not null default 1
);
create table public.harpia_condo_units(
  id uuid primary key default gen_random_uuid(),
  condo_id uuid not null references public.harpia_condominiums(id) on delete restrict,
  label text not null check(length(btrim(label)) between 1 and 80),
  contact text not null default '' check(length(contact)<=160),
  occupancy text not null default 'vacant' check(occupancy in ('vacant','owner','rent','works')),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  revision bigint not null default 1,
  unique(condo_id,id)
);
create unique index harpia_condo_unit_label on public.harpia_condo_units(condo_id,lower(btrim(label))) where not archived;
create table public.harpia_condo_requests(
  id uuid primary key default gen_random_uuid(),
  condo_id uuid not null references public.harpia_condominiums(id) on delete restrict,
  unit_id uuid,
  title text not null check(length(btrim(title)) between 1 and 180),
  notes text not null default '' check(length(notes)<=3000),
  owner_name text not null default '' check(length(owner_name)<=150),
  due_date date,
  status text not null default 'open' check(status in ('open','progress','resolved')),
  created_at timestamptz not null default now(),
  revision bigint not null default 1,
  foreign key(condo_id,unit_id) references public.harpia_condo_units(condo_id,id) on delete restrict
);
create index harpia_condo_requests_status on public.harpia_condo_requests(condo_id,status,due_date);

create function private.harpia_condo_revision() returns trigger language plpgsql set search_path='' as $body$
begin
  if (new.id,new.created_at) is distinct from (old.id,old.created_at) then
    raise exception 'Identificação imutável';
  end if;
  if tg_table_name <> 'harpia_condominiums' then
    if new.condo_id is distinct from old.condo_id then raise exception 'Condomínio imutável'; end if;
  end if;
  new.revision := old.revision + 1;
  return new;
end
$body$;
revoke all on function private.harpia_condo_revision() from public;

alter table public.harpia_condominiums enable row level security;
revoke all on table public.harpia_condominiums from public, anon, authenticated;
grant select,insert,update on table public.harpia_condominiums to authenticated;
create trigger harpia_condo_revision before update on public.harpia_condominiums
for each row execute function private.harpia_condo_revision();
create policy condo_read on public.harpia_condominiums for select to authenticated
using (private.user_has_permission((select auth.uid()), 'condominiums.view') or private.user_has_permission((select auth.uid()), 'condominiums.manage'));
create policy condo_insert on public.harpia_condominiums for insert to authenticated
with check (private.user_has_permission((select auth.uid()),'condominiums.manage') and revision=1);
create policy condo_update on public.harpia_condominiums for update to authenticated
using (private.user_has_permission((select auth.uid()),'condominiums.manage'))
with check (private.user_has_permission((select auth.uid()),'condominiums.manage'));

alter table public.harpia_condo_units enable row level security;
revoke all on table public.harpia_condo_units from public, anon, authenticated;
grant select,insert,update on table public.harpia_condo_units to authenticated;
create trigger harpia_condo_revision before update on public.harpia_condo_units
for each row execute function private.harpia_condo_revision();
create policy condo_read on public.harpia_condo_units for select to authenticated
using (private.user_has_permission((select auth.uid()), 'condominiums.view') or private.user_has_permission((select auth.uid()), 'condominiums.manage'));
create policy condo_insert on public.harpia_condo_units for insert to authenticated
with check (private.user_has_permission((select auth.uid()),'condominiums.manage') and revision=1);
create policy condo_update on public.harpia_condo_units for update to authenticated
using (private.user_has_permission((select auth.uid()),'condominiums.manage'))
with check (private.user_has_permission((select auth.uid()),'condominiums.manage'));

alter table public.harpia_condo_requests enable row level security;
revoke all on table public.harpia_condo_requests from public, anon, authenticated;
grant select,insert,update on table public.harpia_condo_requests to authenticated;
create trigger harpia_condo_revision before update on public.harpia_condo_requests
for each row execute function private.harpia_condo_revision();
create policy condo_read on public.harpia_condo_requests for select to authenticated
using (private.user_has_permission((select auth.uid()), 'condominiums.view') or private.user_has_permission((select auth.uid()), 'condominiums.manage'));
create policy condo_insert on public.harpia_condo_requests for insert to authenticated
with check (private.user_has_permission((select auth.uid()),'condominiums.manage') and revision=1);
create policy condo_update on public.harpia_condo_requests for update to authenticated
using (private.user_has_permission((select auth.uid()),'condominiums.manage'))
with check (private.user_has_permission((select auth.uid()),'condominiums.manage'));
