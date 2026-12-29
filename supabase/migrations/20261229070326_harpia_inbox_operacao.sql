create table public.harpia_inbox_status(
 conversation_id text primary key references public.inbox_conversations(id) on delete cascade,
 closed_at timestamptz,
 labels text[] not null default '{}' check(cardinality(labels)<=40 and octet_length(labels::text)<=2200)
);
create table public.harpia_inbox_reads(
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 conversation_id text not null references public.inbox_conversations(id) on delete cascade,
 last_read_at timestamptz not null default now(),
 primary key(user_id,conversation_id)
);
create index hp_inbox_reads_by_conversation on public.harpia_inbox_reads(conversation_id);
alter table public.harpia_inbox_status enable row level security;
alter table public.harpia_inbox_reads enable row level security;
revoke all on public.harpia_inbox_status,public.harpia_inbox_reads from public,anon,authenticated;
grant select,insert,update on public.harpia_inbox_status,public.harpia_inbox_reads to authenticated;
create policy hp_status_select on public.harpia_inbox_status for select to authenticated using (exists(select 1 from public.inbox_conversations c where c.id=conversation_id));
create policy hp_status_insert on public.harpia_inbox_status for insert to authenticated with check (private.user_has_permission((select auth.uid()),'inbox.manage') and exists(select 1 from public.inbox_conversations c where c.id=conversation_id));
create policy hp_status_update on public.harpia_inbox_status for update to authenticated using(private.user_has_permission((select auth.uid()),'inbox.manage')) with check(private.user_has_permission((select auth.uid()),'inbox.manage') and exists(select 1 from public.inbox_conversations c where c.id=conversation_id));
create policy hp_reads_own on public.harpia_inbox_reads for all to authenticated using(user_id=(select auth.uid()) and exists(select 1 from public.inbox_conversations c where c.id=conversation_id)) with check(user_id=(select auth.uid()) and exists(select 1 from public.inbox_conversations c where c.id=conversation_id));
