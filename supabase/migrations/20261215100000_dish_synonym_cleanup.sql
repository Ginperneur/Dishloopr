-- Synonym cleanup: backup table, blocklist with a guard trigger, and the two helpers
-- the clean-dish-synonyms function uses. Idempotent: safe to run more than once.

-- 1. Old synonym lists, one row per judged dish per run. The earliest row per dish is the original.
CREATE TABLE IF NOT EXISTS public.dish_synonyms_backup (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  dish_id uuid NOT NULL REFERENCES public.dishes(id) ON DELETE CASCADE,
  synonyms text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dish_synonyms_backup_dish_idx ON public.dish_synonyms_backup (dish_id, created_at);
ALTER TABLE public.dish_synonyms_backup ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read dish synonym backups" ON public.dish_synonyms_backup;
CREATE POLICY "Admins read dish synonym backups" ON public.dish_synonyms_backup
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

-- 2. Words that are never a synonym: loose ingredients and generic menu words.
--    Dish kinds such as pizza, sushi, burger or pasta are deliberately NOT here, so margherita keeps "pizza".
CREATE TABLE IF NOT EXISTS public.dish_synonym_blocklist (
  term text PRIMARY KEY CHECK (term = lower(btrim(term)) AND term <> ''),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.dish_synonym_blocklist ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins manage dish synonym blocklist" ON public.dish_synonym_blocklist;
CREATE POLICY "Admins manage dish synonym blocklist" ON public.dish_synonym_blocklist
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

INSERT INTO public.dish_synonym_blocklist (term) VALUES
  ('tomaat'), ('tomaten'), ('tomatensaus'), ('kaas'), ('mozzarella'), ('parmezaan'), ('parmezaanse kaas'),
  ('rucola'), ('pesto'), ('ui'), ('uien'), ('knoflook'), ('saus'), ('sauzen'), ('citroen'), ('paprika'),
  ('champignons'), ('olijven'), ('pijnboompitten'), ('truffelmayonaise'), ('mayonaise'), ('ketchup'),
  ('sla'), ('komkommer'), ('augurk'), ('ei'), ('spek'), ('bacon'), ('kip'), ('rundvlees'), ('vlees'), ('vis'),
  ('groenten'), ('brood'), ('broodje'), ('sandwich'),
  ('voorgerecht'), ('hoofdgerecht'), ('bijgerecht'), ('dessert'), ('lunch'), ('diner'), ('menu'),
  ('vegetarisch'), ('vegan'), ('veganistisch'), ('glutenvrij'), ('halal'),
  ('krokant'), ('huisgemaakt'), ('vers'), ('warm'), ('koud'), ('klein'), ('groot')
ON CONFLICT (term) DO NOTHING;

-- 3. Guard on every write: blocked words are left out of dishes.synonyms. They are dropped quietly
--    instead of raising, so menu imports that create dishes with model-supplied synonyms keep working.
--    A dish that is itself named after a blocked word (Broodje, Sandwich) keeps its synonyms.
CREATE OR REPLACE FUNCTION public.strip_blocked_dish_synonyms()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.synonyms IS NULL OR cardinality(NEW.synonyms) = 0 THEN RETURN NEW; END IF;
  IF EXISTS (SELECT 1 FROM public.dish_synonym_blocklist b WHERE b.term = lower(btrim(NEW.name))) THEN RETURN NEW; END IF;
  NEW.synonyms := COALESCE((
    SELECT array_agg(u.s ORDER BY u.ord)
    FROM unnest(NEW.synonyms) WITH ORDINALITY AS u(s, ord)
    WHERE NOT EXISTS (SELECT 1 FROM public.dish_synonym_blocklist b WHERE b.term = lower(btrim(u.s)))
  ), '{}');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS strip_blocked_dish_synonyms ON public.dishes;
CREATE TRIGGER strip_blocked_dish_synonyms
  BEFORE INSERT OR UPDATE OF synonyms ON public.dishes
  FOR EACH ROW EXECUTE FUNCTION public.strip_blocked_dish_synonyms();

-- 4. Suspect dishes not judged yet. blocked: synonyms on the blocklist (removed without a model).
--    candidates: synonyms that are the name of another dish (a model decides). Other synonyms are left alone.
CREATE INDEX IF NOT EXISTS dishes_lower_name_idx ON public.dishes (lower(name));

DROP FUNCTION IF EXISTS public.suspect_synonym_dishes(uuid, integer);
CREATE FUNCTION public.suspect_synonym_dishes(p_after uuid, p_limit integer DEFAULT 50)
RETURNS TABLE (id uuid, name text, synonyms text[], candidates text[], blocked text[])
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT d.id, d.name, d.synonyms, COALESCE(c.candidates, '{}'), COALESCE(c.blocked, '{}')
  FROM public.dishes d
  CROSS JOIN LATERAL (
    SELECT array_agg(x.s) FILTER (WHERE x.is_blocked) AS blocked,
           array_agg(x.s) FILTER (WHERE NOT x.is_blocked AND x.is_dish) AS candidates
    FROM (
      SELECT s,
        EXISTS (SELECT 1 FROM public.dish_synonym_blocklist bl WHERE bl.term = lower(btrim(s)))
          AND NOT EXISTS (SELECT 1 FROM public.dish_synonym_blocklist own WHERE own.term = lower(btrim(d.name))) AS is_blocked,
        EXISTS (SELECT 1 FROM public.dishes o WHERE lower(o.name) = lower(btrim(s)) AND o.id <> d.id) AS is_dish
      FROM unnest(d.synonyms) AS s
    ) x
  ) c
  WHERE d.id > p_after
    AND cardinality(d.synonyms) > 0
    AND NOT EXISTS (SELECT 1 FROM public.dish_synonyms_backup b WHERE b.dish_id = d.id)
    AND (c.blocked IS NOT NULL OR c.candidates IS NOT NULL)
  ORDER BY d.id
  LIMIT LEAST(GREATEST(p_limit, 1), 500);
$$;

-- 5. Backup and update in one transaction. Rows whose new list is not a subset of the current
--    list are skipped, so this can only ever remove synonyms. Returns the number of dishes changed.
CREATE OR REPLACE FUNCTION public.apply_dish_synonym_cleanup(p_rows jsonb)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer;
BEGIN
  WITH input AS (
    SELECT (r->>'id')::uuid AS id,
           COALESCE(ARRAY(SELECT jsonb_array_elements_text(r->'synonyms')), '{}') AS synonyms
    FROM jsonb_array_elements(p_rows) AS r
  ), ok AS (
    SELECT d.id, COALESCE(d.synonyms, '{}') AS old_synonyms, i.synonyms AS new_synonyms
    FROM public.dishes d JOIN input i ON i.id = d.id
    WHERE i.synonyms <@ COALESCE(d.synonyms, '{}')
  ), saved AS (
    INSERT INTO public.dish_synonyms_backup (dish_id, synonyms)
    SELECT id, old_synonyms FROM ok
    RETURNING dish_id
  )
  UPDATE public.dishes d SET synonyms = ok.new_synonyms
  FROM ok
  WHERE d.id = ok.id AND d.synonyms IS DISTINCT FROM ok.new_synonyms;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.suspect_synonym_dishes(uuid, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.apply_dish_synonym_cleanup(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.suspect_synonym_dishes(uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.apply_dish_synonym_cleanup(jsonb) TO service_role;
