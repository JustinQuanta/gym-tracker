alter table public.workouts add column notified_at timestamptz;

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- Server-only accessor for Vault secrets (used by edge functions with the service role key)
create or replace function public.get_app_secret(secret_name text)
returns text language sql stable security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = secret_name limit 1;
$$;
revoke execute on function public.get_app_secret(text) from public, anon, authenticated;
grant execute on function public.get_app_secret(text) to service_role;

-- Vault secrets (created separately, never committed):
--   vapid_keys  : {"publicKey": JWK, "privateKey": JWK}  (ECDSA P-256)
--   cron_secret : random hex string
-- Reminder schedule:
-- select cron.schedule('send-reminders', '*/15 * * * *', $$
--   select net.http_post(
--     url := 'https://<project-ref>.supabase.co/functions/v1/send-reminders',
--     headers := jsonb_build_object('Content-Type','application/json','x-cron-secret',(select decrypted_secret from vault.decrypted_secrets where name='cron_secret')),
--     body := '{}'::jsonb, timeout_milliseconds := 20000)
-- $$);
