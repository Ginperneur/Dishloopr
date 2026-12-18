# Oplevering beheerportaal volgens goedgekeurde mockup

Datum: 17 en 18 december 2026
Werkmap: `~/dishloopr-werk/admin-bouw`, branch `feat/admin-mockup-bouw`, basis `origin/main` 671a9e2.
Niets is gecommit, gepusht, gepubliceerd of op productie uitgevoerd. Van productie is alleen het schema gelezen (catalogus, geen gegevens).

## 1. Gewijzigde bestanden

Nieuw:
- `src/components/admin/AdminScreen.tsx` (Overzicht, Datakwaliteit, Berichten, Omzet, Inzichten, Catalogus, Systeem, gereedschapspagina's)
- `src/components/admin/TodayPage.tsx` (Vandaag met wachtrijen, Claims, Contact, Website aanvullen)
- `src/components/admin/RestaurantsPage.tsx`, `RestaurantPage.tsx` (lijst en detail met 6 tabs)
- `src/components/admin/ui.tsx`, `adminRoutes.ts`, `todayData.ts`, `admin.css` (afgebakend met `:where(.dl-admin)`)
- `src/components/admin/FunctionMenu.tsx`, `functionSearch.ts` (uit de overdracht)
- `src/lib/claimActions.ts` (claims uit beide bronnen op bron + ID)

Gewijzigd:
- `src/pages/AdminPanel.tsx`: nieuwe shell. `useAuth`, `useAdminCheck` en de servercontroles zijn behouden.
- `src/App.tsx`: route `/admin/*`.
- `src/components/admin/AdminSearch.tsx`: Cmd/Ctrl+K als losse dialoog.
- `src/components/admin/adminSections.tsx`: `renderSection` en `hasSection`.
- `src/components/admin/AddRestaurantModal.tsx`: optioneel gestuurd openen.
- `src/components/admin/adminQueues.ts`: een mislukte telling geeft nu een fout en geen lege wachtrij. Dit was een bestaande fout.

Verwijderd: `AdminToday.tsx`, `AdminSidebar.tsx`, `RestaurantsList.tsx`. Deze zijn vervangen door de bestanden hierboven.

De overige beheercomponenten zijn ingebed op de nieuwe routes. Ze tonen dezelfde knoppen en gegevens, maar in de mockupstijl. Dat geldt onder meer voor reviews, gerechten, outreach, nieuwsbrief, rollen, instellingen en de Menuservice-bestellingen.

Bestaande fouten die de echte proeven (sectie 2b) blootlegden, zijn in deze componenten minimaal hersteld. Zonder nieuwe functies en zonder ontwerpwijziging:

| Bestand | Fout | Herstel |
|---|---|---|
| `UpgradeReviewRequests.tsx` | Preview kandidaten riep eerst het echte verzendpad aan en crashte bij een fout. | Alleen de `dry_run`-aanroep, met een foutmelding. |
| `CompletenessScore`, `RestaurantAudit`, `DuplicateMerger`, `BrokenImageChecker`, `SeoHealthMonitor` | De leeslus stopte na 300 restaurants. | Per 300 lezen met een vaste volgorde tot een korte pagina. |
| `DuplicateMerger.tsx` | Bij een mislukte stap werd toch verwijderd, en de bevestiging beloofde dat favorieten mee zouden gaan. | Elke stap stopt bij een fout. De bevestiging meldt dat favorieten verloren gaan. |
| `OutreachManager.tsx` | Instellingen opslaan overschreef de herinneringsinstelling van Opvolging. | Alleen de eigen velden worden opgeslagen. |
| `RevenueDashboard.tsx` | Goedgekeurde of gepubliceerde betaalde nieuwsbriefplaatsingen telden niet mee. | Statussen paid, approved en published tellen mee. |
| `SpotlightBookingsManager.tsx` | Verlopen reserveringen telden als bezet. | Zelfde regel als `spotlight_taken`. |
| `NotificationManager.tsx` | Join zonder foreign key, dus de lijst bleef altijd leeg. | Profielen worden apart gelezen en een fout wordt getoond. |
| `QuickSeoPageWizard.tsx` | `confidence_score` 100 past niet in numeric(3,2). | Waarde 1. |
| `BulkActionsManager.tsx` | De stadskeuzelijst bleef leeg tot "Laden", en verbergen ging buiten `restaurants_verborgen` om. | Steden laden bij openen, verbergen via `admin_set_restaurants_hidden`. |
| `ReservationLinkDetector`, `LinkHealthChecker`, `EmptyDishesManager` | Pauzeer en Annuleren deden niets (verouderde state). | Ref. |
| `MenuScraper.tsx` | De eindmelding gaf altijd 0 gelukt. | Telling in de lus. |
| `ManualMenuUpload.tsx` | De badge "Scrape mislukt" week af van het filter. | Zelfde statusregel. |
| `SeoHealthMonitor.tsx` | Een melding leidde nergens heen. | De naam is een link naar het restaurant of SEO-pagina's. |
| `ClaimsVerificationManager.tsx`, `src/lib/claimActions.ts` | Een ongeldige logcategorie maakte dat logregels bij vergrendelen, ontgrendelen en betwisten nooit werden opgeslagen. Betwisten liet een halve toestand achter. | Categorie `admin`, geen ongeldige claimstatus. |
| `ClaimAnalytics.tsx` | Oude aanvragen (`claim_requests`) telden niet mee. | Beide bronnen tellen mee. |
| `SearchAnalytics.tsx` | Geen resultaten toonde het totaal aantal zoekopdrachten. | Alleen pogingen met 0 resultaten. |
| `DishesManager`, `CitiesManager` | Hernoemen herschreef de slug (publieke URL), waardoor keukenkoppelingen braken. | De slug blijft. |
| `RateLimitMonitor.tsx` | De tekstwaarde 'false' werd met boolean vergeleken, dus de schakelaar stond na herladen verkeerd. | Opslaan en lezen als tekst. |
| `ErrorBoundary.tsx`, `ErrorLogsViewer.tsx` | Afmeldtokens (`?t=`) uit de URL kwamen in de foutlogs en in beeld. | Alleen het pad wordt opgeslagen en getoond. |
| `CollectionsManager.tsx` | Een trager, ouder zoekantwoord overschreef de keuzelijst. | Alleen het laatste antwoord telt. |
| `AdminScreen.tsx` | De teller bij Zonder gerechten telde een andere groep dan de lijst, en de omzetstatussen weken af van de check-constraint. | Teller weg (toont "Niet geteld"). Statussen gelijk aan de constraint. |

Database, migraties, serverfuncties, prijzen, abonnementen en beleid: niets gewijzigd. Fouten in serverfuncties staan in sectie 8.

## 2. Tests en uitslag

Er zijn twee soorten tests:
- **2a, nep-Supabase:** opbouw, navigatie, toegankelijkheid en beeld, tegen `e2e/admin/mock-supabase.mjs` op 127.0.0.1.
- **2b, echte database:** de mutatieproeven uit de matrix, tegen een geïsoleerd Supabase-testproject.

### 2a. Nep-Supabase

| Onderdeel | Uitslag |
|---|---|
| `npx tsc --noEmit -p tsconfig.app.json` | geen fouten |
| `npm run build` | geslaagd. Prebuild sitemap kreeg geen env en sloeg over (`\|\| true`). Er zijn geen bestanden buiten de werkmap gewijzigd. |
| ESLint, vergeleken met de basis | 0 nieuwe fouten, 6 oude fouten weg, 12 nieuwe waarschuwingen `react-refresh/only-export-components` (zelfde soort als bestaande code) |
| `bun test e2e/` (unit) | dezelfde 9 fouten als de basis 671a9e2. Geen nieuwe. Let op: bun pakt ook de Playwright-specs in `e2e/admin` op; sluit die map uit. |
| `admin-menu.spec.ts` (uit de overdracht) | 4/4 groen op 1440 en 390 px: zoeken, wissen, geen resultaat, toetsen, terugkeer, iedere ingang herlaadbaar zonder overloop |
| `admin-flows.spec.ts` | 36/36 groen in losse runs |
| `admin-access.spec.ts` | 21/21 groen |
| `admin-visual.spec.ts` | 43 beeldparen |
| Na alle herstellingen (18 dec) | `vite build` geslaagd, `tsc` schoon, `admin-menu` + `admin-flows` + `admin-access` samen 58/58 groen in één run (2,3 min) |

Wat de functionele proeven dekken:
- oude `?section=`-links en aliassen;
- claims;
- contact;
- website aanvullen;
- restaurantlijst en detail;
- terug met herstel van filters, pagina en scrollpositie;
- J/K tijdens typen en in dialogen;
- nooit twee dialogen tegelijk;
- stijlen lekken niet naar bezoekerspagina's;
- rechten: uitgelogd, geen beheerder, sessie kwijt;
- zoektermen website, coordinaten, API bescherming, inbox en claim-funnel;
- browsergeschiedenis;
- focus na een dialoog;
- laden, fout en leeg;
- breedtes 320, 430, 768, 1024 en 1280 zonder horizontale overloop;
- groepslinks;
- Inzichten, Campagnes en Omzet met echte bronnen.

Zie `testuitvoer-playwright.txt` voor de laatste gecombineerde run: 54 geslaagd. Twee proeven liepen in die run vast toen de Mac in slaapstand ging (duur 4,5 en 15,6 minuten zonder eigen time-out). Ze slaagden vóór en, voor `website`, ook na die run los.

Fouten die tijdens het testen in de bouw zijn gevonden en hersteld:
1. Een klik op Afhandelen ging verloren als de notitie nog focus had.
2. Terug herstelde de scrollpositie niet.
3. Na het sluiten van een dialoog ging de focus naar `body`.
4. Bij volledige uitval meldde Vandaag "alle wachtrijen leeg". Dit was een bestaande fout.
5. Kale groepslinks (`/admin/omzet`, `/admin/inzichten`, `/admin/systeem`) gaven "niet gevonden".
6. In Datakwaliteit werd tekst afgekapt.

Opnieuw draaien:

```bash
cd ~/dishloopr-werk/admin-bouw
ADMIN_PICS=<pad>/bron/pics.json npx --no-install playwright test -c e2e/admin/playwright.config.ts admin-menu.spec.ts admin-flows.spec.ts admin-access.spec.ts
ADMIN_REF_DIR=<pad>/referentie ADMIN_PICS=<pad>/bron/pics.json npx --no-install playwright test -c e2e/admin/playwright.config.ts admin-visual.spec.ts
```

### 2b. Echte database (geïsoleerd testproject)

**Opzet**
- Supabase-project `dishloopr-test` (ref `icgovlkvioidllmiavfv`, gratis, Frankfurt), los van productie.
- Het schema is opgebouwd uit een alleen-lezen catalogusopname van productie, met tabellen, functies, triggers, RLS, policies, rechten en buckets. Er zijn geen gegevens en geen geheimen overgenomen.
- De repo-migraties konden productie niet nabouwen (zie sectie 8).
- Alle 84 serverfuncties draaien in het testproject, met dezelfde JWT-instellingen als `config.toml`.
- In het testproject zijn geen sleutels voor mail, Stripe, Twilio, Firecrawl of AI gezet. Daardoor kan er niets echt verzonden of afgerekend worden.
- Productieref `uktafmxojymsojqewzuy` wordt door alle scripts geweigerd.

**Bestanden**
- `e2e/admin/seed-testproject.mjs`: testgegevens en testaccounts, via de auth-admin-API.
- `e2e/admin/echt-setup.mjs`: vult opnieuw en logt de testbeheerder in via de API, zonder wachtwoordveld.
- `e2e/admin/playwright.echt.config.ts`, `e2e/admin/echt.ts`.
- Specs: `echt-vandaag`, `echt-wachtrijen`, `echt-restaurants`, `echt-berichten-omzet` en `echt-inzichten-systeem`.

**Werkwijze**
- Elke proef handelt via de UI als ingelogde testbeheerder.
- Daarna wordt de databasetoestand gecontroleerd met de service-sleutel van het testproject. Die sleutel wordt alleen gebruikt om klaar te zetten en te controleren, nooit om de handeling zelf te doen.
- Groepen konden parallel draaien op eigen poorten, met eigen testrijen en zonder reset (`ECHT_PORT`, `ECHT_STATE`, `ECHT_NO_RESET`).

**Eindrun, alles na elkaar met verse testgegevens: 70 geslaagd, 6 rood (14,2 min).** Het complete log staat in `testuitvoer-echt.txt`.
- **Rood door ontbrekende functies in de bestaande schermen**, alle vier open in de matrix:
  - geen periodekeuze in Populair/Geen resultaten;
  - geen periodekeuze in Gebruikersgedrag;
  - verlooprisico-rijen zijn niet klikbaar;
  - geen regioveld bij steden.
- **Rood door een serverfunctie:** de AI-noodstop (zie sectie 8).
- **Rood door een race in Collecties.** Hersteld en daarna 4 van 4 keer groen.
- **Twee proeven staan bewust op `test.fail`.** Ze tonen fouten die niet zonder serverwijziging te herstellen zijn: favorieten bij samenvoegen en coördinaten bij een onvolledig adres.

Opnieuw draaien (geheimen van het testproject in een eigen bestand, buiten de repo):

```bash
cd ~/dishloopr-werk/admin-bouw && set -a && . <pad>/testproject.env && set +a && ECHT_STATE=<pad>/echt-state.json npx --no-install playwright test -c e2e/admin/playwright.echt.config.ts
```

## 3. Acceptatiematrix

Zie `resultaten.json` (64 regels). De telling per status:

| Status | Aantal | Toelichting |
|---|---|---|
| geslaagd | 42 | De matrixproef is echt uitgevoerd en groen. Voor 38 regels gebeurde dat tegen het echte testproject. |
| vervangen | 4 | bulk-import, google-enrich, featured-slots, sponsored. Elk heeft een opvolger, een redirecttest en een reden met commit. |
| open | 12 | Zie de tabel hieronder. |
| geblokkeerd | 6 | Zie de tabel hieronder. |

**Open (12).** Bij elke regel staat in `resultaten.json` wat wel is aangetoond.

| Regel | Wat ontbreekt | Oorzaak |
|---|---|---|
| reviews | groepsactie | functie ontbreekt in het bestaande scherm |
| event-releases | afwijsactie | functie ontbreekt in het bestaande scherm |
| collections | volgorde binnen een collectie wijzigen | functie ontbreekt in het bestaande scherm |
| notifications | status "mislukt" en opnieuw proberen | functie ontbreekt in het bestaande scherm |
| search-analytics | periodekeuze | nieuwe functionaliteit |
| user-insights | periodekeuze | nieuwe functionaliteit |
| churn | klikbare rijen | nieuwe functionaliteit |
| cities | regioveld | nieuwe functionaliteit |
| duplicates | favorieten gaan verloren | serverwijziging nodig |
| geocode | onvolledig adres krijgt willekeurige coördinaten | serverwijziging nodig |
| upgrade-reviews | dry run werkt niet zonder mailsleutel; nieuwsbriefstatus 'sent' bestaat niet | serverwijziging nodig |
| rate-limits | AI-noodstop werkt niet | serverwijziging nodig |

**Geblokkeerd (6).** Alles is aangetoond tot de grens van de externe dienst.

| Regel | Ontbrekende externe dienst |
|---|---|
| restaurant-mail | mailsleutel (de serverfunctie weigert ook de voorvertoning zonder sleutel) |
| newsletter | mailsleutel |
| reservation-outreach | mailsleutel |
| menu-scraper | Firecrawl |
| manual-menu | Lovable AI |
| ai-classify | Gemini/Lovable AI |

`node tests/oplevering.cjs resultaten.json` faalt daarom bewust op de 18 open en geblokkeerde regels. Een regel staat alleen op geslaagd als de proef echt is uitgevoerd.

## 4. Visuele vergelijking

Open `vergelijking.html` (43 paren, PNG's in `beelden/`). Het gaat om dezelfde Chrome-versie, breedte, thema en foto's. Alleen de demoknop "Voorbeeld" van de referentie is gemaskeerd.

Er zijn zes paren uit een eerdere run van dezelfde code: desk-menu-leeg, desk-restaurants-lang, mob-vandaag, mob-restaurants-leeg, w320-vandaag en w320-restaurants. Herhalen liep vast op slaapstand. Deze pagina's zijn daarna niet meer gewijzigd.

## 5. Resterende verschillen met de mockup

- Gegevens: aantallen, namen en data komen uit de bron (hier testgegevens) en niet uit het voorbeeld. De termijnstatus hangt af van het tijdstip, via de bestaande `workingDaysSince`.
- Restaurants: 50 per pagina in plaats van 12. Knop "Gevonden restaurants" in plaats van "CSV importeren", omdat CSV-import is vervallen.
- Datakwaliteit:
  - de kolom 7 dagen toont "Nog geen vergelijking", omdat er geen weekhistorie is;
  - de taakbalk toont "Menu ophalen" uit `scrape_queue`, zonder knop Hervatten (er bestaat geen hervatfunctie);
  - de rij "Onvolledige Google-gegevens" is weggelaten (vervallen);
  - rijen zonder telbron tonen "Niet geteld".
- Campagnes: Verzonden en Laatste mail alleen voor Eigenaren benaderen en Nieuwsbrief. De andere drie versturen via een serverfunctie zonder leesbare historie en tonen "Niet geteld".
- Omzet:
  - bestellingen alleen uit `package_orders`. Owner Pro en evenementen staan niet in de tabel (andere bron);
  - omzet per product en het volledige bestellingenbeheer staan onder Vandaag › Menuservice (via de link "Menuservice behandelen").
- Inzichten:
  - Kerncijfers opent het bestaande KPI-dashboard in een brede dialoog;
  - Gebruikersgedrag en Verlooprisico tonen een omschrijving in plaats van een aantal (geen telbron).
- Restaurantdetail: openingstijden tonen "Ingevuld" als het formaat niet als schema te lezen is. Mailen is uitgeschakeld zonder gekoppelde eigenaar.
- Ingebedde bestaande beheerschermen houden hun eigen indeling binnen de mockupstijl.
- De sluitknop in dialogen staat circa 6 px lager dan in de referentie.
- Het mobiele toetsenbord is niet in beeld gebracht: headless Chrome toont geen schermtoetsenbord.

## 6. Alleen in testomgeving vastgesteld

Alle proeven draaiden alleen in testomgevingen: de nep-Supabase (2a) en het geïsoleerde testproject (2b). Op productie is niets uitgevoerd.

In het testproject zijn wel beproefd:
- RLS en rechten (zonder adminrol geweigerd);
- triggers, zoals de menu-drempel die een verborgen restaurant zichtbaar maakt;
- databasefuncties;
- serverfuncties: `verify-claim`, `dish-screening`, `approve-discovery-restaurant`, `geocode-restaurants` (met de echte PDOK), `detect-reservation-links` en `link-health-checker`.

Niet beproefd, omdat in het testproject bewust geen sleutels staan:
- echte e-mailaflevering;
- Stripe-betalingen en webhooks;
- sms;
- Firecrawl;
- AI-functies.

Een testpostvak en Stripe-testsleutels in het testproject zijn nodig om de geblokkeerde regels af te ronden.

## 7. Terugdraaiplan

De wijziging zit alleen in de frontend en heeft geen migraties.
- Vóór samenvoegen: branch `feat/admin-mockup-bouw` niet samenvoegen. `main` blijft ongewijzigd.
- Na samenvoegen: `git revert <merge-commit>` en opnieuw publiceren via Lovable. Geen data-actie nodig.
- Oude links blijven in beide versies werken: de oude versie gebruikt `?section=`, de nieuwe stuurt die door.

## 8. Bevindingen buiten de opdracht (niet gewijzigd)

Deze bevindingen vragen een wijziging in serverfuncties of in de database. Dat valt buiten deze overdracht. Ze worden pas actief na publicatie via Lovable.

**1. AI-noodstop werkt niet.**
- Plek: `supabase/functions/_shared/rateLimit.ts:91` en `:107`.
- Oorzaak: `app_settings.value` is tekst, maar de code vergelijkt met `=== false`.
- Gevolg: met de schakelaar uit geeft `ai-recommendations` 429 of 200 in plaats van 503.
- Herstel: `String(map.get("ai_features_enabled")) === "false"`, en hetzelfde voor `rate_limiting_enabled`.

**2. Favorieten gaan verloren bij samenvoegen.**
- Oorzaak: RLS op `favorites` staat de beheerder niet toe ze te verplaatsen, en de cascade bij het verwijderen wist ze.
- Herstel: een samenvoegfunctie met SECURITY DEFINER aan de serverkant.

**3. Onvolledig adres krijgt willekeurige coördinaten.**
- Plek: `supabase/functions/_shared/pdokGeocode.ts:65-67`.
- Gevolg: een adres zonder postcode en zonder huisnummer krijgt de eerste PDOK-gok in de stad, met status success.
- Herstel: zonder huisnummer `{ ok: false, reason: 'incomplete_address' }` teruggeven.

**4. Vrije mail houdt afgemelde contacten niet buiten.**
- Plek: `send-restaurant-bulk-email`.
- Gevolgen:
  - de sleutelcontrole staat vóór `preview_only`, dus zelfs het aantal ontvangers bekijken faalt zonder mailsleutel;
  - `exclude_unsubscribed` wordt nergens gebruikt, dus afgemelde contacten worden niet uitgesloten;
  - verzendingen worden niet opgeslagen.

**5. Reviewverzoeken.**
- Plek: `send-upgrade-review-request`.
- Gevolgen:
  - de sleutelcontrole staat vóór de dry run;
  - het nieuwsbriefpad filtert op status `'sent'`, maar die waarde staat de check-constraint niet toe (bedoeld is `'published'`).

**6. Schema van productie wijkt af van de repo.**
- De repo-migraties (`supabase/migrations` en `drizzle/migrations`) bouwen productie niet na.
- Er ontbreken onder meer de tabellen `search_logs`, `presale_targets`, `restaurant_optout_requests`, `restaurants_verborgen`, `restaurant_contacts`, `website_check_results`, `restaurant_merges` en `search_synonyms`.
- Er ontbreken functies zoals `search_log_report`, `log_search`, `restaurant_stats_summary` en `request_restaurant_optout`.
- Er ontbreken kolommen zoals `dishes.dish_group`.
- Gevolg: een herstel of nieuwe omgeving vanuit de repo is onvolledig. Een idempotente migratie die de huidige definities vastlegt, dekt dit af.

**7. Geheimtabellen.**
- `claim_verification_secrets` en `internal_job_secrets` hebben tabelrechten voor `anon` en `authenticated`.
- RLS staat aan zonder één policy, dus ze zijn afgeschermd.
- Het intrekken van die rechten verkleint het risico als RLS ooit uitgaat.

**8. Kleine bestaande oneffenheden die als open zijn gemeld.** Het gaat om functies die ontbreken in bestaande schermen; dat is nieuwe functionaliteit:
- groepsactie bij reviews;
- afwijsactie bij evenementen;
- volgorde binnen een collectie;
- status "mislukt" in de verzendwachtrij;
- periodekeuze in zoekstatistiek en gebruikersgedrag;
- klikbare verlooprijen;
- regioveld bij steden.
