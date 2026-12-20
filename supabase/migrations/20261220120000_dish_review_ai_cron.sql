-- Run dish-review-ai every hour at minute 45 (admin-automation runs at 15), so new scraped
-- dish suggestions are judged without an admin. 25 restaurants without an owner per run.
-- Idempotent: an existing job of the same name is replaced.
DO $do$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'dish-review-ai';
    PERFORM cron.schedule('dish-review-ai', '45 * * * *', $cron$
      SELECT net.http_post(url := 'https://uktafmxojymsojqewzuy.supabase.co/functions/v1/dish-review-ai',
        headers := jsonb_build_object('Content-Type', 'application/json',
          'x-cron-secret', (SELECT secret FROM public.internal_job_secrets WHERE name = 'cron')),
        body := '{"limit": 25}'::jsonb);
    $cron$);
  END IF;
END $do$;
