-- As conversas de grupo não geram leads, conversões, mensagens individuais ou eventos de vendas.
create table public.harpia_wa_groups (
 id uuid primary key default gen_random_uuid(),
 account_id uuid not null references public.inbox_channel_accounts(id),
 remote_jid text not null check(remote_jid ~ '^[0-9-]{5,80}@g[.]us$'),
 subject text not null default 'Grupo do WhatsApp' check(length(subject) between 1 and 256),
 last_at timestamptz,
 unique(account_id,remote_jid)
);
create index hp_wa_group_activity on public.harpia_wa_groups(last_at desc);
create table public.harpia_wa_history (
 id uuid primary key default gen_random_uuid(),
 group_id uuid not null references public.harpia_wa_groups(id),
 external_id text not null check(length(external_id) between 1 and 256),
 author_ref text,
 author_name text check(length(author_name)<=128),
 mine boolean not null,
 kind text not null check(kind in ('text','image','audio','video','document','sticker')),
 body text check(length(body)<=65536),
 sent_at timestamptz not null,
 unique(group_id,external_id)
);
create index hp_wa_history_time on public.harpia_wa_history(group_id,sent_at desc,id desc);
create table public.harpia_wa_reactions (
 id uuid primary key default gen_random_uuid(),
 conversation_id text references public.inbox_conversations(id) on delete cascade,
 group_id uuid references public.harpia_wa_groups(id),
 external_id text not null check(length(external_id) between 1 and 256),
 actor_ref text not null check(length(actor_ref) between 1 and 180),
 mine boolean not null,
 emoji text not null check(length(emoji)<=36),
 reacted_at timestamptz not null,
 constraint hp_wa_one_target check(num_nonnulls(conversation_id,group_id)=1),
 unique nulls not distinct(conversation_id,group_id,external_id,actor_ref)
);
create index hp_wa_group_reactions on public.harpia_wa_reactions(group_id,external_id) where group_id is not null;
create function private.hp_wa_latest_reaction() returns trigger language plpgsql set search_path='' as $$
begin
 if old.reacted_at>new.reacted_at or (old.reacted_at=new.reacted_at and old.emoji='') then return null; end if;
 return new;
end
$$;
create trigger hp_wa_latest before update on public.harpia_wa_reactions for each row execute function private.hp_wa_latest_reaction();
create function private.hp_wa_history_activity() returns trigger language plpgsql set search_path='' as $$
begin
 update public.harpia_wa_groups set last_at=new.sent_at where id=new.group_id and (last_at is null or last_at<new.sent_at);
 return new;
end
$$;
create trigger hp_wa_activity after insert on public.harpia_wa_history for each row execute function private.hp_wa_history_activity();
revoke all on function private.hp_wa_history_activity(),private.hp_wa_latest_reaction() from public,anon,authenticated;
alter table public.harpia_wa_groups enable row level security;
alter table public.harpia_wa_history enable row level security;
alter table public.harpia_wa_reactions enable row level security;
revoke all on public.harpia_wa_groups,public.harpia_wa_history,public.harpia_wa_reactions from public,anon,authenticated;
grant select,insert,update on public.harpia_wa_groups,public.harpia_wa_history,public.harpia_wa_reactions to service_role;
grant select(id,account_id,subject,last_at) on public.harpia_wa_groups to authenticated;
grant select(id,group_id,external_id,author_name,mine,kind,body,sent_at) on public.harpia_wa_history to authenticated;
grant select(id,conversation_id,group_id,external_id,mine,emoji,reacted_at) on public.harpia_wa_reactions to authenticated;
create policy hp_wa_group_read on public.harpia_wa_groups for select to authenticated using (
 private.user_has_permission((select auth.uid()),'inbox.manage') and exists (
   select 1 from public.user_profiles p where p.id=(select auth.uid()) and p.account_type='internal' and p.is_active
 )
);
create policy hp_wa_group_history_read on public.harpia_wa_history for select to authenticated using (
 exists(select 1 from public.harpia_wa_groups g where g.id=group_id)
);
create policy hp_wa_reaction_read on public.harpia_wa_reactions for select to authenticated using (
 (group_id is not null and exists(select 1 from public.harpia_wa_groups g where g.id=group_id))
 or (conversation_id is not null and exists(select 1 from public.inbox_conversations c where c.id=conversation_id))
);

