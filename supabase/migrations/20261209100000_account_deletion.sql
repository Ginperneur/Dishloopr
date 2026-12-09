-- Real account deletion (Google Play and App Store both require it).
-- The delete-account edge function cancels Stripe subscriptions, calls prepare_account_deletion()
-- and then deletes the auth user; ON DELETE CASCADE removes the profile, favourites, lists,
-- reviews and the rest.
-- Idempotent on purpose (Lovable may apply it under another number, or twice).

-- 1. Every remaining foreign key to a user that would block deleting it (NO ACTION / RESTRICT)
--    becomes ON DELETE SET NULL: purchase records, newsletter placements and admin columns such
--    as reviewed_by / created_by keep their row but lose the link to the person.
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT c.conname, c.conrelid::regclass AS tbl, a.attname AS col,
           c.confrelid::regclass AS ref, fa.attname AS refcol
    FROM pg_constraint c
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
    JOIN pg_attribute fa ON fa.attrelid = c.confrelid AND fa.attnum = c.confkey[1]
    WHERE c.contype = 'f'
      AND c.confrelid IN ('auth.users'::regclass, 'public.profiles'::regclass)
      AND c.confdeltype IN ('a', 'r')
      AND cardinality(c.conkey) = 1
      AND c.connamespace = 'public'::regnamespace
  LOOP
    EXECUTE format('ALTER TABLE %s ALTER COLUMN %I DROP NOT NULL', r.tbl, r.col);
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', r.tbl, r.conname);
    EXECUTE format('ALTER TABLE %s ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES %s(%I) ON DELETE SET NULL',
      r.tbl, r.conname, r.col, r.ref, r.refcol);
  END LOOP;
END $$;

-- 2. What the auth cascade cannot do: stop Pro, release the owner's restaurants and remove the
--    ownership rows (restaurant_claims holds phone numbers) that have no foreign key.
CREATE OR REPLACE FUNCTION public.prepare_account_deletion(_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  others uuid[];
  other uuid;
BEGIN
  -- Co-managers of the same restaurants: their Pro is recomputed once this user is gone.
  SELECT coalesce(array_agg(DISTINCT m2.user_id), '{}') INTO others
  FROM public.restaurant_managers m1
  JOIN public.restaurant_managers m2 ON m2.restaurant_id = m1.restaurant_id
  WHERE m1.user_id = _user_id AND m2.user_id <> _user_id AND m2.accepted_at IS NOT NULL;

  DELETE FROM public.owner_pro_subscriptions WHERE user_id = _user_id;
  PERFORM public.sync_owner_pro_restaurants(_user_id);

  -- A restaurant goes back to unclaimed unless another accepted manager remains.
  UPDATE public.restaurants r
  SET claim_status = 'unclaimed', claimed_by_owner_id = NULL
  WHERE (r.claimed_by_owner_id = _user_id
         OR r.id IN (SELECT m.restaurant_id FROM public.restaurant_managers m
                     WHERE m.user_id = _user_id AND m.accepted_at IS NOT NULL))
    AND NOT EXISTS (SELECT 1 FROM public.restaurant_managers m
                    WHERE m.restaurant_id = r.id AND m.user_id <> _user_id AND m.accepted_at IS NOT NULL);
  UPDATE public.restaurants SET claimed_by_owner_id = NULL WHERE claimed_by_owner_id = _user_id;

  DELETE FROM public.restaurant_managers WHERE user_id = _user_id;
  DELETE FROM public.restaurant_claims WHERE user_id = _user_id;
  FOREACH other IN ARRAY others LOOP
    PERFORM public.sync_owner_pro_restaurants(other);
  END LOOP;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.prepare_account_deletion(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_account_deletion(uuid) TO service_role;
