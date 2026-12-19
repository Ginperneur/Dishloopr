-- Founding Partner window: buy before 5 January 2027, so 4 January is the last day.
-- Same end as FOUNDING_WINDOW_END in src/lib/paidPricing.ts and create-package-checkout.
-- Idempotent on purpose (Lovable may apply it under another number, or twice).
CREATE OR REPLACE FUNCTION public.uitgelicht_window_end()
RETURNS timestamptz LANGUAGE sql IMMUTABLE AS $$
  SELECT timestamptz '2027-01-04 23:59:59 Europe/Amsterdam'
$$;
