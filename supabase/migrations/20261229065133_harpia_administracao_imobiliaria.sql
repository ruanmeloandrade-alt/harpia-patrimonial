-- Manual bookkeeping only. No external transfers, insurance binding or notification dispatch.
create table public.harpia_property_records (
 id uuid primary key default gen_random_uuid(),
 condo_id uuid not null references public.harpia_condominiums(id) on delete restrict,
 unit_id uuid not null,
 kind text not null check(kind in ('lease','receipt','bill','transfer','maintenance','insurance','agreement')),
 title text not null check(length(btrim(title)) between 1 and 160),
 party text not null default '' check(length(party)<=180),
 owner_name text not null default '' check(length(owner_name)<=180),
 due_date date not null check(due_date between date '1900-01-01' and date '2199-12-31'),
 end_date date check(end_date>=due_date and end_date<=date '2199-12-31'),
 settled_on date check(settled_on between date '1900-01-01' and date '2199-12-31'),
 amount bigint not null check(amount between 0 and 999999999999),
 charges bigint not null default 0 check(charges between 0 and 99999999999),
 split_bp integer not null default 0 check(split_bp between 0 and 10000),
 increase_bp integer not null default 0 check(increase_bp between -10000 and 10000),
 interest_bp integer not null default 0 check(interest_bp between 0 and 10000),
 fine_bp integer not null default 0 check(fine_bp between 0 and 10000),
 fee_bp integer not null default 0 check(fee_bp between 0 and 10000),
 installments integer not null default 1 check(installments between 1 and 120),
 state text not null default 'open' check(state in ('open','requested','quoted','scheduled','resolved','judicial','private','paid')),
 notes text not null default '' check(length(notes)<=3000),
 source_id uuid,
 archived boolean not null default false,
 created_at timestamptz not null default now(),
 revision bigint not null default 1,
 unique(condo_id,unit_id,id),
 foreign key(condo_id,unit_id) references public.harpia_condo_units(condo_id,id) on delete restrict,
 foreign key(condo_id,unit_id,source_id) references public.harpia_property_records(condo_id,unit_id,id) on delete restrict,
 check((kind='receipt')=(source_id is not null)),
 check(kind<>'lease' or (end_date is not null and end_date<=due_date + interval '50 years' and length(btrim(owner_name))>0 and length(btrim(party))>0 and amount>0)),
 check(kind not in ('receipt','bill','transfer') or (state='paid' and settled_on is not null) or (state='open' and settled_on is null and kind='bill')),
 check(kind<>'receipt' or settled_on is not null),
 check(kind in ('receipt','bill','transfer') or settled_on is null),
 check(kind<>'transfer' or length(btrim(owner_name))>0)
);
create unique index harpia_one_receipt_per_lease_date on public.harpia_property_records(source_id,due_date) where kind='receipt' and not archived;
create index harpia_property_by_unit on public.harpia_property_records(condo_id,unit_id,kind,due_date);
create function private.harpia_property_guard() returns trigger language plpgsql set search_path='' as $body$
declare lease public.harpia_property_records;
begin
 if tg_op='UPDATE' and (new.kind,new.unit_id,new.source_id) is distinct from (old.kind,old.unit_id,old.source_id) then
  raise exception 'Vínculo não pode ser modificado' using errcode='23514';
 end if;
 if new.kind='receipt' then
  select * into lease from public.harpia_property_records where id=new.source_id and kind='lease' and unit_id=new.unit_id and condo_id=new.condo_id;
  if not found or new.due_date not between lease.due_date and lease.end_date then raise exception 'Contrato inválido' using errcode='23514'; end if;
  if tg_op='INSERT' then
   if lease.archived then raise exception 'Contrato arquivado' using errcode='23514'; end if;
   new.owner_name:=lease.owner_name;
   new.split_bp:=lease.split_bp;
   new.party:=lease.party;
  end if;
 end if;
 return new;
end
$body$;
revoke all on function private.harpia_property_guard() from public;
create trigger hp_property_guard before insert or update on public.harpia_property_records for each row execute function private.harpia_property_guard();
create trigger hp_property_revision before update on public.harpia_property_records for each row execute function private.harpia_condo_revision();
alter table public.harpia_property_records enable row level security;
revoke all on public.harpia_property_records from public,anon,authenticated;
grant select,insert,update on public.harpia_property_records to authenticated;
create policy hp_management_read on public.harpia_property_records for select to authenticated using (private.user_has_permission((select auth.uid()),'condominiums.manage'));
create policy hp_management_write on public.harpia_property_records for insert to authenticated with check (private.user_has_permission((select auth.uid()),'condominiums.manage') and revision=1);
create policy hp_management_revise on public.harpia_property_records for update to authenticated using (private.user_has_permission((select auth.uid()),'condominiums.manage')) with check (private.user_has_permission((select auth.uid()),'condominiums.manage'));
