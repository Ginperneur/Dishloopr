ALTER TABLE public.owner_pro_subscriptions
  ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'stripe',
  ADD COLUMN IF NOT EXISTS apple_original_transaction_id text,
  ADD COLUMN IF NOT EXISTS apple_product_id text,
  ADD COLUMN IF NOT EXISTS apple_environment text;

ALTER TABLE public.owner_pro_subscriptions DROP CONSTRAINT IF EXISTS owner_pro_subscriptions_provider_check;
ALTER TABLE public.owner_pro_subscriptions ADD CONSTRAINT owner_pro_subscriptions_provider_check
  CHECK (provider IN ('stripe', 'apple'));

CREATE UNIQUE INDEX IF NOT EXISTS owner_pro_subs_apple_original_tx
  ON public.owner_pro_subscriptions (apple_original_transaction_id);