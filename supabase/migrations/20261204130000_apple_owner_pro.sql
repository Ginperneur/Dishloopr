-- Owner Pro bought in the iOS app through Apple (In-App Purchase) lives in the same table as
-- Stripe subscriptions, so is_owner_pro() and sync_owner_pro_restaurants() need no change:
-- an Apple row is 'active' with current_period_end = the App Store expiry date.
-- Rows are written only by the apple-pro-verify and apple-pro-notifications edge functions
-- (service role) after Apple's signature has been checked.
-- Idempotent on purpose (Lovable may apply it under another number, or twice).
ALTER TABLE public.owner_pro_subscriptions
  ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'stripe',
  ADD COLUMN IF NOT EXISTS apple_original_transaction_id text,
  ADD COLUMN IF NOT EXISTS apple_product_id text,
  ADD COLUMN IF NOT EXISTS apple_environment text;

ALTER TABLE public.owner_pro_subscriptions DROP CONSTRAINT IF EXISTS owner_pro_subscriptions_provider_check;
ALTER TABLE public.owner_pro_subscriptions ADD CONSTRAINT owner_pro_subscriptions_provider_check
  CHECK (provider IN ('stripe', 'apple'));

-- Full (not partial) unique index so upserts can target it; Stripe rows keep NULL, which never collides.
CREATE UNIQUE INDEX IF NOT EXISTS owner_pro_subs_apple_original_tx
  ON public.owner_pro_subscriptions (apple_original_transaction_id);
