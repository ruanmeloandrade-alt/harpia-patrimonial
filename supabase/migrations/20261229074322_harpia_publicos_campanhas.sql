-- An operator starts each campaign explicitly. No trigger calls external services.
-- Materialize identifiers and delivery outcomes only. Phone numbers remain in the CRM.
create table public.harpia_campaigns (
 id uuid primary key,
 created_by uuid not null default auth.uid() references auth.users(id),
 audience_id uuid not null references public.harpia_audiences(id),
 audience_revision bigint not null check(audience_revision>0),
 channel_id uuid not null references public.inbox_channel_accounts(id),
 recipient_ids text[] not null check(cardinality(recipient_ids) between 1 and 500 and array_ndims(recipient_ids)=1),
 phrases text[] not null check(cardinality(phrases) between 1 and 50 and array_ndims(phrases)=1),
 intervals_ms integer[] not null check(cardinality(intervals_ms) between 1 and 50 and array_ndims(intervals_ms)=1 and 500 <= all(intervals_ms) and 15000 >= all(intervals_ms)),
 outcomes text[] not null default '{}' check(outcomes <@ array['sent','skipped','review'] and cardinality(outcomes)<=cardinality(recipient_ids)),
 in_flight boolean not null default false,
 cancelled boolean not null default false,
 revision bigint not null default 1,
 created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp(),
 check (not in_flight or (not cancelled and cardinality(outcomes)<cardinality(recipient_ids)))
);
create index harpia_campaign_owner_idx on public.harpia_campaigns(created_by,created_at desc);
alter table public.harpia_campaigns enable row level security;
revoke all on public.harpia_campaigns from public,anon,authenticated;
grant select, insert(id,audience_id,audience_revision,channel_id,recipient_ids,phrases,intervals_ms),update(in_flight,outcomes,cancelled) on public.harpia_campaigns to authenticated;

create policy harpia_campaigns_owner on public.harpia_campaigns for all to authenticated using (
 created_by=(select auth.uid()) and private.user_has_permission((select auth.uid()),'crm.manage')
 and private.user_has_permission((select auth.uid()),'inbox.manage')
) with check (
 created_by=(select auth.uid()) and private.user_has_permission((select auth.uid()),'crm.manage')
 and private.user_has_permission((select auth.uid()),'inbox.manage')
);

create function private.harpia_check_campaign() returns trigger language plpgsql set search_path='' as $body$
declare n integer;
begin
 if tg_op='INSERT' then
  if exists(select 1 from unnest(new.phrases) s where s is null or length(btrim(s)) not between 1 and 4096)
   or array_position(new.intervals_ms,null) is not null
   or exists(select 1 from unnest(new.recipient_ids) x where x is null or length(btrim(x)) not between 1 and 255)
   or (select count(distinct x) from unnest(new.recipient_ids) x)<>cardinality(new.recipient_ids) then
    raise exception 'invalid campaign recipients or rotation';
  end if;
 else
  n:=cardinality(old.outcomes);
  if old.cancelled or n>=cardinality(old.recipient_ids) then raise exception 'campaign closed'; end if;
  if old.in_flight then
    if new.in_flight or new.cancelled or cardinality(new.outcomes)<>n+1
     or new.outcomes[1:n] is distinct from old.outcomes or new.outcomes[n+1] is null then
     raise exception 'invalid delivery acknowledgment';
    end if;
  elsif new.outcomes is distinct from old.outcomes or new.cancelled=new.in_flight then
    raise exception 'claim or cancel expected';
  end if;
  new.revision:=old.revision+1;
  new.updated_at:=clock_timestamp();
 end if;
 if tg_op='INSERT' or new.in_flight then
  if not exists(select 1 from public.harpia_audiences a where a.id=new.audience_id and not a.archived and a.revision=new.audience_revision)
    then raise exception 'audience changed'; end if;
 end if;
 return new;
end;
$body$;
revoke all on function private.harpia_check_campaign() from public,anon,authenticated;
create trigger hp_campaign_check before insert or update on public.harpia_campaigns for each row execute function private.harpia_check_campaign();
