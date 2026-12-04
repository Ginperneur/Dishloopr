-- Admin Vandaag: how many restaurants are hidden until their menu is complete.
-- restaurants_verborgen is not readable from the browser (RLS), so the overview counted 0.
-- Same rule as hidden_for_menu(): no reason, or a reason with a menu word.
-- Idempotent: safe to run twice (Lovable re-applies migrations under a new number).
CREATE OR REPLACE FUNCTION public.admin_hidden_for_menu_count()
RETURNS integer LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Alleen admins' USING ERRCODE = '42501';
  END IF;
  RETURN (
    SELECT count(*)::int FROM public.restaurants_verborgen v
    WHERE v.reden IS NULL OR v.reden ~* '(menu|gerecht|kaart|dish)'
  );
END $$;

REVOKE ALL ON FUNCTION public.admin_hidden_for_menu_count() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_hidden_for_menu_count() TO authenticated;
