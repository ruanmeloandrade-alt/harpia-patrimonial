-- Private media and editorial planning only. No publishing job or external webhook.
insert into storage.buckets(id,name,public,type,versioning_status,file_size_limit,allowed_mime_types)
values('harpia-agenda','harpia-agenda',false,'STANDARD','DISABLED',26214400,array['image/png','image/jpeg','video/mp4','video/quicktime']);
create table public.harpia_post_plans(
 id uuid primary key default gen_random_uuid(),
 created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
 start_at timestamptz not null,
 channels text[] not null check(cardinality(channels) between 1 and 2 and channels <@ array['Instagram','Facebook']),
 format text not null check(format in ('feed','reels','carousel')),
 caption text not null default '' check(length(caption)<=2200),
 media jsonb not null check(jsonb_typeof(media)='array' and jsonb_array_length(media) between 1 and 10 and octet_length(media::text)<=12000),
 archived boolean not null default false,
 created_at timestamptz not null default now()
);
create index hp_plans_by_time on public.harpia_post_plans(start_at) where not archived;
create index hp_plans_by_author on public.harpia_post_plans(created_by);
alter table public.harpia_post_plans enable row level security;
revoke all on public.harpia_post_plans from public,anon,authenticated;
grant select,insert on public.harpia_post_plans to authenticated;
grant update(archived) on public.harpia_post_plans to authenticated;
create policy hp_post_read on public.harpia_post_plans for select to authenticated using(private.user_has_permission((select auth.uid()),'calendar.view') or private.user_has_permission((select auth.uid()),'calendar.manage'));
create policy hp_post_add on public.harpia_post_plans for insert to authenticated with check (private.user_has_permission((select auth.uid()),'calendar.manage') and created_by=(select auth.uid()));
create policy hp_post_archive on public.harpia_post_plans for update to authenticated using (private.user_has_permission((select auth.uid()),'calendar.manage')) with check (private.user_has_permission((select auth.uid()),'calendar.manage'));
create policy hp_plans_media_read on storage.objects for select to authenticated using(bucket_id='harpia-agenda' and (private.user_has_permission((select auth.uid()),'calendar.view') or private.user_has_permission((select auth.uid()),'calendar.manage')));
create policy hp_plans_media_write on storage.objects for insert to authenticated with check (bucket_id='harpia-agenda' and split_part(name,'/',1)=(select auth.uid())::text and private.user_has_permission((select auth.uid()),'calendar.manage'));
create policy hp_plans_media_cleanup on storage.objects for delete to authenticated using(bucket_id='harpia-agenda' and split_part(name,'/',1)=(select auth.uid())::text and private.user_has_permission((select auth.uid()),'calendar.manage') and not exists (select 1 from public.harpia_post_plans p where p.created_by=(select auth.uid()) and p.id::text=split_part(name,'/',2)));
