-- "Bekend om": one signature dish for a free restaurant, up to five with Owner Pro.
-- Production had a unique index (uniq_signature_per_restaurant, created outside the migrations) that
-- allowed only one per restaurant, so Pro could never get the five it is sold with. The limit now
-- lives in a trigger. Admins, moderators and server jobs may set up to five for any restaurant.
-- Signature dishes do not affect the public order (search, /eten pages and positions ignore them).
-- Safe to run twice.

DROP INDEX IF EXISTS public.uniq_signature_per_restaurant;

-- Same Pro rule as the dashboard (useOwnerTier): paid tier or complimentary Pro.
CREATE OR REPLACE FUNCTION public.signature_dish_limit(_restaurant_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE WHEN r.owner_tier = 'pro' OR coalesce(r.owner_pro_override, false) THEN 5 ELSE 1 END
  FROM public.restaurants r
  WHERE r.id = _restaurant_id
$$;

REVOKE ALL ON FUNCTION public.signature_dish_limit(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.signature_dish_limit(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.enforce_signature_dish_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_limit integer;
  v_count integer;
BEGIN
  IF NOT coalesce(NEW.is_signature, false) OR (TG_OP = 'UPDATE' AND coalesce(OLD.is_signature, false)) THEN
    RETURN NEW;
  END IF;
  IF auth.uid() IS NULL OR public.is_moderator_or_admin(auth.uid()) THEN
    v_limit := 5;
  ELSE
    v_limit := coalesce(public.signature_dish_limit(NEW.restaurant_id), 1);
  END IF;
  -- Serialise stars per restaurant so two quick taps cannot both pass the count.
  PERFORM pg_advisory_xact_lock(hashtextextended('signature:' || NEW.restaurant_id::text, 0));
  SELECT count(*) INTO v_count
  FROM public.restaurant_dishes
  WHERE restaurant_id = NEW.restaurant_id AND is_signature AND id <> NEW.id;
  IF v_count >= v_limit THEN
    RAISE EXCEPTION 'signature_limit:%', v_limit USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS enforce_signature_dish_limit ON public.restaurant_dishes;
CREATE TRIGGER enforce_signature_dish_limit
  BEFORE INSERT OR UPDATE OF is_signature ON public.restaurant_dishes
  FOR EACH ROW EXECUTE FUNCTION public.enforce_signature_dish_limit();

-- When Pro ends, keep only the longest-standing signature dish, so the extra four are not free.
CREATE OR REPLACE FUNCTION public.trim_signature_dishes_after_pro()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.owner_tier = 'pro' OR coalesce(NEW.owner_pro_override, false) THEN
    RETURN NEW;
  END IF;
  IF NOT (OLD.owner_tier = 'pro' OR coalesce(OLD.owner_pro_override, false)) THEN
    RETURN NEW;
  END IF;
  UPDATE public.restaurant_dishes
  SET is_signature = false
  WHERE restaurant_id = NEW.id AND is_signature
    AND id <> (SELECT d.id FROM public.restaurant_dishes d
               WHERE d.restaurant_id = NEW.id AND d.is_signature
               ORDER BY d.updated_at, d.id LIMIT 1);
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trim_signature_dishes_after_pro ON public.restaurants;
CREATE TRIGGER trim_signature_dishes_after_pro
  AFTER UPDATE OF owner_tier, owner_pro_override ON public.restaurants
  FOR EACH ROW
  WHEN (OLD.owner_tier IS DISTINCT FROM NEW.owner_tier OR OLD.owner_pro_override IS DISTINCT FROM NEW.owner_pro_override)
  EXECUTE FUNCTION public.trim_signature_dishes_after_pro();

REVOKE ALL ON FUNCTION public.enforce_signature_dish_limit() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.trim_signature_dishes_after_pro() FROM PUBLIC, anon, authenticated;

-- set_signature_dish replaced every star with one; keep it for one-dish callers but let it add
-- when the restaurant still has room (Pro), so it never silently removes Pro choices.
CREATE OR REPLACE FUNCTION public.set_signature_dish(_restaurant_id uuid, _rd_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF NOT (
    public.has_role(v_uid, 'admin'::app_role)
    OR EXISTS (SELECT 1 FROM public.restaurants r WHERE r.id = _restaurant_id AND r.claimed_by_owner_id = v_uid)
    OR EXISTS (SELECT 1 FROM public.restaurant_managers rm
               WHERE rm.restaurant_id = _restaurant_id AND rm.user_id = v_uid AND rm.accepted_at IS NOT NULL
                 AND rm.role IN ('editor'::manager_role, 'primary_owner'::manager_role))
  ) THEN
    RAISE EXCEPTION 'Not authorized to set signature dish for this restaurant';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.restaurant_dishes
                 WHERE id = _rd_id AND restaurant_id = _restaurant_id AND status = 'approved_by_admin') THEN
    RAISE EXCEPTION 'Target dish is not an approved dish for this restaurant';
  END IF;
  IF (SELECT count(*) FROM public.restaurant_dishes WHERE restaurant_id = _restaurant_id AND is_signature AND id <> _rd_id)
     >= coalesce(public.signature_dish_limit(_restaurant_id), 1) THEN
    UPDATE public.restaurant_dishes SET is_signature = false, updated_at = now()
    WHERE restaurant_id = _restaurant_id AND is_signature AND id <> _rd_id;
  END IF;
  UPDATE public.restaurant_dishes SET is_signature = true, updated_at = now() WHERE id = _rd_id;
END $$;
