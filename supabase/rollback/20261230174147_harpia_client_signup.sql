-- Roll back the Edge handlers first. Keep all profiles, CRM rows and receipts.
drop trigger if exists queue_harpia_client_signup on public.user_profiles;
drop function if exists private.queue_harpia_client_signup();
drop function if exists public.sync_harpia_client_signup(uuid);
notify pgrst, 'reload schema';
