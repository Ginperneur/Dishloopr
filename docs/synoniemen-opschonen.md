# Synoniemen van gerechten opschonen

Zoeken matcht exact op `dishes.synonyms`. Oude menu-imports zetten daar ingrediënten en andere gerechten in, waardoor "pizza" restaurants met alleen carpaccio toonde.

## Wat er gebeurt

- `dish_synonym_blocklist`: losse ingrediënten en losse woorden (tomaat, kaas, broodje, dessert). Een trigger op `dishes` laat die woorden weg bij elke insert of update van `synonyms`. Soorten gerechten (pizza, sushi, burger) staan er bewust niet op, zodat margherita "pizza" houdt. Een gerecht dat zelf zo heet (Broodje, Sandwich) houdt zijn synoniemen.
- `clean-dish-synonyms` (edge function, alleen admins): pakt gerechten met een synoniem op de blokkeerlijst of een synoniem dat exact de naam van een ander gerecht is. Woorden van de blokkeerlijst gaan weg zonder model. Over namen van andere gerechten beslist het model: is dit gerecht hetzelfde als of een soort van dat woord, dan blijft het. Alle andere synoniemen blijven ongemoeid.
- `dish_synonyms_backup`: van elk beoordeeld gerecht de oude lijst, in dezelfde transactie als de wijziging. De SQL-functie weigert alles wat geen pure verwijdering is.

## Draaien

Dry run (schrijft niets, geeft een rapport van 50 gerechten):

```bash
curl -s "$SUPABASE_URL/functions/v1/clean-dish-synonyms" -H "Authorization: Bearer $ADMIN_TOKEN" -H "apikey: $SUPABASE_ANON_KEY" -H "Content-Type: application/json" -d '{}'
```

Volledige run, pas na akkoord van de eigenaar (herhaalt tot er niets meer te doen is; opnieuw starten gaat verder waar het bleef):

```bash
SUPABASE_URL=... SUPABASE_ANON_KEY=... ADMIN_TOKEN=... node scripts/clean-dish-synonyms.mjs
```

`ADMIN_TOKEN` is het access token van een ingelogde admin.

## Terugzetten

De oudste backuprij per gerecht is het origineel. De trigger tijdelijk uit, anders vallen woorden van de blokkeerlijst weer weg:

```sql
ALTER TABLE public.dishes DISABLE TRIGGER strip_blocked_dish_synonyms;
UPDATE public.dishes d SET synonyms = b.synonyms
FROM (SELECT DISTINCT ON (dish_id) dish_id, synonyms FROM public.dish_synonyms_backup ORDER BY dish_id, created_at, id) b
WHERE b.dish_id = d.id;
ALTER TABLE public.dishes ENABLE TRIGGER strip_blocked_dish_synonyms;
```

## Nieuwe gerechten

`scrape-menu`, `parse-menu` en `classify-dishes` geven het model dezelfde regel mee
(`SYNONYM_RULES` in `_shared/synonymCleanup.ts`) en voegen geen modelsynoniemen meer toe
aan bestaande gedeelde gerechten. De trigger blijft de harde grens voor blokwoorden.
Draai `clean-dish-synonyms` opnieuw om nieuwe gerechten na te lopen: gerechten die al
in de backup staan worden overgeslagen.

## Familie-uitbreiding in de zoekfunctie

`search_restaurants` staat alleen in de database, niet in de repo. Een treffer op een
synoniem haalt de hele `canonical_slug`-familie van dat gerecht binnen. Een synoniem op
een gerecht uit een andere familie (pizza op Calzone shoarma) lekt daardoor die familie
in de resultaten. Drie bekende gevallen zijn weggehaald in
`20261216100000_synonym_family_leaks.sql`. De blijvende oplossing zit in de functie zelf.
