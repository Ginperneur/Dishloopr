# Oplevering eigenarenpagina's en eigenaarsdashboard

Datum: 18 december 2026
Status: **gedeeltelijk geverifieerd** (bijgewerkt 19 december 2026, middag)

## Update 19 december 2026, middag: Bekend om en team gebouwd

- **Bekend om (F096, A015), geslaagd op het testproject:**
  - gratis houdt één ster, ook via de API;
  - Pro kiest tot vijf, en de sterren blijven na herladen staan;
  - na het einde van Pro blijft er één over.
  - Proeven: `supabase/tests/signature-limit-sql.ts` (15/15) en `e2e/eigenaar/bekend-om-pro.spec.ts`.
  - PR #110.
- **Teamtoegang (F154), geslaagd op het testproject.** Wat werkt:
  - de Pro-eigenaar nodigt uit;
  - de collega logt in met dat e-mailadres en ziet het restaurant als Teamlid;
  - een teamlid beheert Mijn pagina, Gasten (reviews en privéfeedback) en Resultaat;
  - betalingen, Zichtbaarheid, Owner Pro, het team en de terugkeeracties blijven bij de eigenaar, in de database en op het scherm;
  - stopt Pro, dan stopt ook de toegang.
  - Proef: `e2e/eigenaar/team.spec.ts`.
- **A023 blijft geblokkeerd:** de echte aankomst van de uitnodigingsmail is niet gecontroleerd. Die mail loopt via Lovable-mail en werkt alleen op productie.
- Regressie: alle eigenaarsproeven slagen (88). Een schermproef (1440px donker) faalde één keer en slaagde bij herhalen 16/16.

## Update 19 december 2026

- **Opgelost of nu getest:** F026, F030, F058, F079, F094, F147 en A016 zijn geslaagd. Proeven: `e2e/eigenaar/open-punten.spec.ts` (7/7). Log: `eigenaren-bewijs-2026-12-18/open-punten-2026-12-19.log`.
- **F030 (posities)** is gecontroleerd op productie, alleen lezen. Na migratie 0098 geven alle 151 gemeten restaurants posities. De oude en nieuwe functie geven dezelfde uitkomst.
- **Twee fouten opgelost:**
  - de tagkaart beloofde "onbeperkt tags" bij Pro, terwijl het maximum 1 gratis plus 3 extra per categorie is;
  - een melding over een gewonnen collectieplek stuurde naar Gasten in plaats van naar Mijn collecties (`promo-auctions`).
- **Opgeruimd:**
  - de tagprijs van €5 staat nu als `PRICES.tag` in `paidPricing.ts`; het bedrag is gelijk gebleven;
  - `/feedback/:id` heeft nu een h1.
- **Founding-grens:** volgens het vastgelegde besluit loopt het venster tot en met 5 januari 2027. De code en de tekst volgen dat al; de mockuptekst "vóór" vervalt.
- **Nieuw open punt:** Pro wordt op het web en in de app verkocht met "vijf gerechten onder Bekend om" en "toegang voor je team". Geen van beide werkt (F096, F154). Bouwen of de belofte schrappen is jouw besluit.
- Nog niet uitgevoerd: F035 (zoeken via Google Places, vraagt de sleutel in het testproject), F137 (geen Founding-pakket in het testproject) en A007 (vraagt mail).

Alles wat zonder externe sleutels of toestel te testen is, is gebouwd en getest. Betalingen (Stripe), mail en de winkelaankoop in de app konden niet echt worden doorlopen. Er staan 2 bekende fouten en 3 besluiten open.

Niets is gecommit, gepusht of gepubliceerd. Er is geen productiedata of databasestructuur gewijzigd. Alle proeven draaiden tegen het geïsoleerde testproject `icgovlkvioidllmiavfv`. Na elke run is de testdata hersteld en gecontroleerd.

## Waar staat het

| Wat | Waar |
|---|---|
| Code | worktree `~/dishloopr-werk/eigenaren-bouw`, branch `feat/eigenaren-mockup-bouw` (vanaf `093faae`), niet gecommit |
| Ingevulde controlelijst | `docs/eigenaren-controlelijst-2026-12-18.csv` (198 regels) |
| Bewijs (proefuitvoer, 160 schermbeelden, logboeken) | `~/dishloopr-werk/eigenaren-bewijs-2026-12-18/` |
| Referentiebeelden mockup | scratchpad `ref/` (tijdelijk; opnieuw te maken met `shoot.mjs` uit de ZIP) |

## Wat is gebouwd

### Dashboard (`/eigenaar/<onderdeel>`)
- Eén dashboard volgens de mockup. Er zijn vijf hoofdplekken: Vandaag, Mijn pagina, Gasten, Resultaat en Zichtbaarheid. Daarnaast is er Instellingen.
- Op de computer staat de navigatie in een zijbalk. Op mobiel staat er een onderbalk met Alle functies.
- Alle functies opent met Cmd+K, Ctrl+K of de menuknop. Het paneel Hulp en sneltoetsen opent met `?`.
- De restaurantkiezer laadt bij elke wissel de rechten van die vestiging opnieuw. Tijdens het laden toont het scherm "Je gegevens laden", zodat er geen flits van "Beperkte toegang" is.
- Alle oude adressen blijven werken: `/owner`, `/dashboard`, `/owner-dashboard`, `?tab=`, `?section=` en de terugkeerparameters na betalen. Een onbekend `/eigenaar/x` gaat naar Vandaag.
- **Bekend om** werkt met ster, wisselen na bevestiging en het voorgestelde gerecht bevestigen of afwijzen.
- **Aanbod per pagina** komt uit de echte RPC `uitgelicht_page_offers`.
- **Resultaat** heeft de mockup-antwoordkaart met echte cijfers. Klikken op Reserveren heten nooit boeking.
- **Foutstaat:** lukt het laden van de restaurants niet, dan toont het scherm een melding met "Opnieuw proberen". Eerder stond er ten onrechte "Nog geen restaurant".
- **Verifieer je restaurant** opent nu de claimpagina uit de mockup, met code per e-mail of een bewijsstuk. De oude dialoog met Google, DNS, HTML en €1 is verwijderd.

### Publieke pagina's (in `PublicOwnerShell`)
- `/voor-restaurants` is de landing. `/for-restaurants` verwijst daarheen.
- Verder zijn deze pagina's omgebouwd: uitnodiging, afmelden, bedankt, `/claim`, `/claim/:slug` (methode, code, bewijs, status), pakketten met afrekenstap, plekken en bieden, betaalde plekken en aanmelden.
- Prijzen komen uit `paidPricing` en de status-RPC's. Afrekenen gaat via de bestaande checkout-functies. In de app wordt alleen Pro verkocht.

### Verwijderd
- Oude navigatie: OwnerSidebar, OwnerTabHeader, OwnerCommandPalette, OwnerHelpDialog en `ownerTabs.ts`.
- ForRestaurantsPage.
- Oude verificatie: VerificationRequiredDialog, GoogleBusinessVerification en DomainEmailVerification.
- Code voor sms-verificatie die nooit werd uitgevoerd.

## Tests en uitkomsten

| Testsoort | Uitgevoerd | Geslaagd | Mislukt | Overgeslagen |
|---|---|---|---|---|
| Playwright, functioneel (`functies.spec.ts`) | 55 | 55 | 0 | 0 |
| Playwright, claim en verificatie | 5 | 5 | 0 | 0 |
| Playwright, schermen: 6 plekken en landing, 5 breedtes, licht en donker | 20 | 20 | 0 | 0 |
| Playwright, 9 publieke pagina's, 5 breedtes, licht en donker | 10 | 10 | 0 | 0 |
| Playwright, toegankelijkheid | 3 | 3 | 0 | 0 |
| Deno, routes van het dashboard | 28 | 28 | 0 | 0 |
| Bun, unittests `e2e/*.test.ts` | 150 | 141 | 9 | 0 |
| Contrast (`tests/contrast.cjs`) | 34 paren | 34 | 0 | 0 |
| `tsc`, `npm run build` | 2 | 2 | 0 | 0 |

**Toelichting bij de tabel:**
- De 9 mislukte bun-tests falen precies zo op de schone basis `093faae`. Ze staan buiten deze bouw: rangorde, beoordelingsdrempel, reconciliatie, openingstijden en webhooks.
- In de laatste volledige Playwright-ronde (93 proeven) mislukte 1 proef: afmelden. De oorzaak lag in de proef: die vulde het formulier in voordat de restaurantgegevens geladen waren. Na de aanpassing slaagt de hele functionele set: 55/55.
- Eén eerdere oude-linkproef mislukte één keer en slaagde daarna 9 keer op rij.
- ESLint toont op de gewijzigde bestanden alleen bestaande `any`-meldingen, in TagManager en UitgelichtOffers.

### Controlelijst (198 regels)

| Status | Functies (F) | Acceptatie (A) | Totaal |
|---|---|---|---|
| geslaagd | 154 | 15 | 169 |
| geblokkeerd | 17 | 6 | 23 |
| mislukt | 1 | 1 | 2 |
| niet uitgevoerd | 2 | 1 | 3 |
| niet van toepassing | 1 | 0 | 1 |

- Status "geslaagd" staat er alleen waar een proef of codecontrole de verwachting dekt. Wat alleen in code is bekeken, staat als niet uitgevoerd of geblokkeerd, of heeft een kanttekening in de kolom Afwijking.
- Niet uitgevoerd: F035, F137 en A007 (stand 19 december).

## Visuele vergelijking

Telkens op 1440 en 390 px zij aan zij vergeleken met de referentiebeelden uit de mockup:
- dashboard: Vandaag (licht en donker), Mijn pagina, Gasten, Resultaat en Zichtbaarheid;
- publiek: landing, uitnodiging, claim (methodekeuze), pakketten, plekken en bieden, en aanmelden.

**Uitkomsten:**
- Opbouw, letters, kleuren, witruimte en volgorde komen overeen. Pakketten en de claimstap zijn vrijwel pixelgelijk.
- De kop van Aanmelden was te klein. Dat is gelijkgetrokken met de mockup.

**Verschillen die blijven, met reden:**
- **Testdata:**
  - reviewnamen tonen "Gast", vanwege RLS op `public_profiles`;
  - er zijn geen foto's en geen posities in het testproject;
  - de mockup-schakelaar "Voorbeeld" bestaat bewust niet in de app.
- **Plekken en bieden** heeft vier extra blokken met de bestaande uitleg en de rekentool. Die zijn behouden om geen inhoud te verliezen.
- **Aanmelden** begint met een zoekstap tegen dubbele aanmeldingen. De mockup toont direct het formulier.
- **De mockup gebruikte voorbeeldtekst.** De voorbeeldcode, voorbeelddatums en voorbeeldnamen zijn vervangen door echte gegevens of een eerlijke termijn ("binnen 2 werkdagen").

## Fouten gevonden en opgelost

1. Na betalen toonde elke terugkeer-URL "Betaling ontvangen", zonder controle van de betaling. Nu staat er "We controleren je betaling" met waar het resultaat verschijnt. De proef controleert op 36 links dat er geen succeswoorden verschijnen.
2. Een laadfout zag eruit als "Nog geen restaurant". Er is nu een foutstaat met "Opnieuw proberen", inclusief een proef.
3. Tijdens het laden flitste "Beperkte toegang". Na een vestigingswissel bleven de rechten van de vorige zaak staan.
4. Op Vandaag stond de aanvraagstatus twee keer. Nu staat er één blok in mockupopmaak.
5. Interne links wezen nog naar `/owner-dashboard`. Dat is aangepast voor login, claimbevestiging, tags en de codebevestiging.
6. Inloggen vanaf de claimpagina verloor de zoekterm. Dat is opgelost.
7. Teamuitnodiging: de tekst beloofde toegang na inloggen, terwijl er geen mail uitgaat en niets de uitnodiging accepteert. De tekst is nu eerlijk; de functie zelf werkt nog niet (zie blokkades).
8. Een proeffixture lekte `owner_tier = pro` naar een testrestaurant. De fixture herstelt dat nu bij het opruimen.

## Blokkades: wat ontbreekt en hoe te herhalen

| Blokkade | Wat ontbreekt | Risico | Herhalen |
|---|---|---|---|
| Stripe (F140-F143, F146, F159, A018) | Een gerechtpagina met 10 of meer restaurants in het testproject | Op 19-12-2026 met Stripe-testsleutels doorlopen en geslaagd: tag, Menuservice, evenement, Stadsspotlight, nieuwsbrief, Owner Pro, Facturen en opzeggen in het portaal (e2e/eigenaar/stripe-test.spec.ts). Daarbij gevonden en opgelost: de webhook sloeg geen enkele pakketbestelling op (42P10). Nog niet bewezen: Uitgelicht, Topplek, bod, Groei, Dominant, Collectieplek, routing en losse betalingen | Merge PR #112 en laat Lovable `stripe-webhook` opnieuw deployen. Vul het testproject met een betaalde pagina om de rest te doorlopen |
| Mail (F037, F045, F060, A007, A008, A011) | Verzendsleutel en een testpostvak | Codeverzending, goedkeuringsmail en het hervatten van een code zijn niet bewezen. De limieten (30 min, 5 pogingen, 60 s) zijn wel unit-getest | Zet de mailsleutel naar een testdomein en doorloop `/claim/:slug` met code |
| App-aankoop (F157, A021) | iOS- of Android-sandboxaccount | Herstellen, maand, jaar en verlopen in de app zijn niet bewezen | Test met TestFlight of een interne Play-test met een sandboxaccount |
| Bekend om, vijf bij Pro (F096, A015) | Databasebesluit: unieke index `uniq_signature_per_restaurant` | Pro krijgt één gerecht in plaats van vijf | Index aanpassen na jouw besluit. De UI ondersteunt nu één gerecht |
| Team (F154, A023, **mislukt**) | Uitnodigingsmail en een acceptatieroute (niets zet `restaurant_team_members` op `accepted`) | Teamleden krijgen nooit toegang. Dat was al zo vóór deze bouw | Aparte bouw: mail versturen en accepteren bij inloggen |

## Besluiten die bij jou liggen

1. **€1-verificatie:** volgens de overdracht vervalt die voor nieuwe aanvragen. Dat is nu zo gebouwd. Een al betaalde aanvraag loopt via de webhook gewoon door. PR #105 herstelde deze route net; wil je hem houden, dan moet de oude dialoog terug.
2. **Founding-grens:** de mockup zegt "vóór 5 januari 2027", de code rekent "tot en met 5 januari 2027". De tekst volgt nu de code. Kies welke klopt.
3. **Bekend om met vijf gerechten bij Pro:** vraagt een wijziging van de database-index.
4. **Tagprijs €5** staat als losse constante, niet in `paidPricing.ts`. Verplaatsen raakt prijsbeleid; dat is niet zonder akkoord gedaan.

**Overige opmerkingen:**
- Schemadrift: `request_restaurant_optout` bestaat in productie, maar staat in geen enkele migratie.
- Privacy: door RLS op `public_profiles` zien eigenaren reviewers als "Gast".
- De gastenpagina `/feedback/:id` heeft geen h1.
- Edge-functies sturen na betalen nog naar `/owner-dashboard?...`. Dat werkt via de vertaling; aanpassen vraagt een deploy.

## Zelf testen

```bash
cd ~/dishloopr-werk/eigenaren-bouw
```

```bash
set -a; . /pad/naar/testproject.env; set +a
```

```bash
WIDTHS=1440,768,430,390,320 npx playwright test -c e2e/eigenaar/playwright.config.ts --reporter=line
```

- Het env-bestand bevat `TEST_SUPABASE_URL`, `TEST_SUPABASE_ANON_KEY` en `TEST_SUPABASE_SERVICE_KEY` van het testproject.
- De config weigert de productie-ref.
- Schermbeelden komen in `test-results/eigenaar/app/`. Playwright leegt die map bij elke run.

Handmatig bekijken: start vite tegen het testproject (zoals de config doet) en open `http://localhost:8091/voor-restaurants` of `/eigenaar/vandaag`.
