-- Only profiles created after activation participate. No historical backfill.
-- The existing on_auth_user_created trigger remains the sole profile writer.
create table if not exists private.harpia_client_signup (
  client_id uuid primary key references public.user_profiles(id) on delete cascade,
  registered_at timestamptz not null default now(),
  lead_id text unique,
  linked_at timestamptz,
  constraint signup_completion_pair check ((lead_id is null) = (linked_at is null))
);
alter table private.harpia_client_signup enable row level security;
revoke all on table private.harpia_client_signup from public, anon, authenticated, service_role;

create or replace function private.queue_harpia_client_signup()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into private.harpia_client_signup(client_id)
  values (new.id) on conflict (client_id) do nothing;
  return new;
end;
$$;
revoke all on function private.queue_harpia_client_signup() from public, anon, authenticated, service_role;

drop trigger if exists queue_harpia_client_signup on public.user_profiles;
create trigger queue_harpia_client_signup after insert on public.user_profiles
for each row when (new.account_type = 'client' and nullif(btrim(new.whatsapp), '') is not null)
execute function private.queue_harpia_client_signup();

-- The Edge Function supplies only the ID returned by Auth.getUser().
-- Do not accept caller contacts, permissions or user_metadata as proof of identity.
create or replace function public.sync_harpia_client_signup(p_client_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  ticket private.harpia_client_signup%rowtype;
  person record;
  digits text;
  linked text;
  created boolean := false;
begin
  if coalesce(nullif(current_setting('request.jwt.claim.role', true), ''),
              nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') <> 'service_role' then
    raise exception 'service_role required' using errcode = '42501';
  end if;

  select p.full_name, btrim(p.whatsapp) as phone, u.email, u.email_confirmed_at
  into person from public.user_profiles p join auth.users u on u.id = p.id
  where p.id = p_client_id and p.is_active and p.account_type = 'client'
    and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now())
  for share of p, u;
  if not found then raise exception 'inactive or invalid client' using errcode = '42501'; end if;

  -- Concurrent logins, retries and a response lost after commit all use one receipt.
  select * into ticket from private.harpia_client_signup where client_id = p_client_id for update;
  if not found then return jsonb_build_object('state', 'existing', 'created', false); end if;
  if person.email_confirmed_at is null or nullif(btrim(person.email), '') is null then
    return jsonb_build_object('state', 'confirm', 'created', false);
  end if;
  if ticket.lead_id is not null then
    return jsonb_build_object('state', 'linked', 'created', false, 'leadId', ticket.lead_id);
  end if;

  -- Never claim a contact based on a shared phone number, name or email.
  select id into linked from public.crm_leads
  where source_action = 'account_created' and source_metadata->>'clientId' = p_client_id::text
  order by created_at, id limit 1;
  if linked is null then
    digits := regexp_replace(coalesce(person.phone,''), '[^0-9]', '', 'g');
    if person.phone !~ '^[+]?[0-9 ().-]+$' or length(digits) not between 10 and 15
       or length(btrim(person.full_name)) not between 2 and 120 then
      raise exception 'invalid registration contact';
    end if;
    if left(digits,2) = '00' then digits := substr(digits,3);
    elsif left(person.phone,1) <> '+' and length(digits) in (10,11) then digits := '55' || digits;
    end if;
    linked := public.admin_ingest_public_lead(
      person.full_name, lower(btrim(person.email)), digits, 'site', 'account_created', '/cadastro',
      null, ticket.registered_at, jsonb_build_object('source','client-signup','clientId',p_client_id)
    );
    created := true;
  end if;
  if not exists (select 1 from public.crm_leads where id = linked
      and source_action = 'account_created' and source_metadata->>'clientId' = p_client_id::text) then
    raise exception 'client link not persisted';
  end if;
  update private.harpia_client_signup set lead_id = linked, linked_at = now() where client_id = p_client_id;
  return jsonb_build_object('state','linked','leadId',linked,'created',created);
end;
$$;
revoke all on function public.sync_harpia_client_signup(uuid) from public, anon, authenticated;
grant execute on function public.sync_harpia_client_signup(uuid) to service_role;
notify pgrst, 'reload schema';
