-- Owner Pro bought in the Android app through Google Play Billing lives in the same table as
-- Stripe and Apple subscriptions, so is_owner_pro() and sync_owner_pro_restaurants() need no
-- change: a Google row is 'active' with current_period_end = the Play expiry time.
-- Rows are written only by the google-pro-verify and google-pro-notifications edge functions
-- (service role) after the Play Developer API has confirmed the purchase token.
-- Idempotent on purpose (Lovable may apply it under another number, or twice).
ALTER TABLE public.owner_pro_subscriptions
  ADD COLUMN IF NOT EXISTS google_purchase_token text,
  ADD COLUMN IF NOT EXISTS google_product_id text;

ALTER TABLE public.owner_pro_subscriptions DROP CONSTRAINT IF EXISTS owner_pro_subscriptions_provider_check;
ALTER TABLE public.owner_pro_subscriptions ADD CONSTRAINT owner_pro_subscriptions_provider_check
  CHECK (provider IN ('stripe', 'apple', 'google'));

-- Full (not partial) unique index so upserts can target it; other rows keep NULL, which never collides.
CREATE UNIQUE INDEX IF NOT EXISTS owner_pro_subs_google_purchase_token
  ON public.owner_pro_subscriptions (google_purchase_token);
