-- Three synonyms made a search pull in an unrelated dish family:
-- "pizza" on Calzone shoarma (shoarma family), "carpaccio" on Dungesneden
-- ossenhaas (ossenhaas family) and "burger" on Steak house burgers (biefstuk
-- family). Remove them, keeping the old list in dish_synonyms_backup.
-- Safe to run again: a dish that no longer has the synonym is skipped.
WITH fix(dish_id, syn) AS (
  VALUES
    ('67d91699-bf6d-4795-931f-1f996079446c'::uuid, 'pizza'),
    ('2b0051c8-f2e3-4e25-a686-81ae7ebcece2'::uuid, 'carpaccio'),
    ('b87a6d55-279f-4979-978d-8e67b758040a'::uuid, 'burger')
),
saved AS (
  INSERT INTO public.dish_synonyms_backup (dish_id, synonyms)
  SELECT d.id, d.synonyms
  FROM public.dishes d
  JOIN fix f ON f.dish_id = d.id
  WHERE f.syn = ANY (d.synonyms)
  RETURNING dish_id
)
UPDATE public.dishes d
SET synonyms = array_remove(d.synonyms, f.syn)
FROM fix f
WHERE f.dish_id = d.id
  AND f.syn = ANY (d.synonyms);
