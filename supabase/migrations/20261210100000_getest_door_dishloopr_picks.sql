-- Restaurants the Dishloopr team visited and loved (owner's request, 10 December 2026), added by hand
-- to "Getest door Dishloopr": Smeagol 040 (Eindhoven), Cornelis Bar & Kitchen (Rotterdam) and
-- Little V (Rotterdam and Den Haag). tested_at is the day they were added; adjust it in the admin
-- (Collecties beheren) when the visit date is known. Idempotent on purpose.

INSERT INTO public.collection_restaurants (collection_id, restaurant_id, sort_order, featured_reason, tested_at)
SELECT c.id, p.restaurant_id,
       coalesce((SELECT max(cr.sort_order) FROM public.collection_restaurants cr WHERE cr.collection_id = c.id), 0) + p.n,
       'Door ons getest: het eten was fantastisch.', date '2026-12-10'
  FROM public.collections c
 CROSS JOIN (VALUES
   ('ac40adba-9a62-4365-a6af-e0540795dc10'::uuid, 1),  -- Smeagol 040, Eindhoven
   ('e61e2dc3-6d7e-4d75-9c24-2b10c24530b9'::uuid, 2),  -- Cornelis Bar & Kitchen, Rotterdam
   ('84539085-a91b-4c32-bb6e-44024933448d'::uuid, 3),  -- Little V, Rotterdam
   ('e2f007ae-09c6-4292-a136-0461f4d427e2'::uuid, 4)   -- Little V Den Haag
 ) AS p(restaurant_id, n)
 WHERE c.slug = 'getest-door-dishloopr'
   AND EXISTS (SELECT 1 FROM public.restaurants r WHERE r.id = p.restaurant_id)
   AND NOT EXISTS (SELECT 1 FROM public.collection_restaurants x
                    WHERE x.collection_id = c.id AND x.restaurant_id = p.restaurant_id);
