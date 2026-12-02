-- Phase 5: push due reminders every 10 minutes.
--
-- Supabase Cron (pg_cron) calls the send-reminders Edge Function through pg_net. The project URL
-- and the service role key come from Vault, so neither is ever written into a migration. Add them
-- once per project (Dashboard > SQL editor):
--
--   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
--   select vault.create_secret('<service role key>', 'service_role_key');
--
-- Until both secrets exist, the job runs and calls nothing.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select cron.schedule(
  'send-reminders',
  '*/10 * * * *',
  $$
  select net.http_post(
    url := project_url.decrypted_secret || '/functions/v1/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || service_role_key.decrypted_secret
    ),
    timeout_milliseconds := 30000
  )
  from vault.decrypted_secrets project_url, vault.decrypted_secrets service_role_key
  where project_url.name = 'project_url' and service_role_key.name = 'service_role_key';
  $$
);
