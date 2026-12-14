# App Store-listing Dishloopr (iOS, Nederlands)

Bron voor App Store Connect. Limieten worden gecontroleerd met
`python3 docs/app-store/check.py`. Geen gedachtestreepjes in zichtbare tekst.

## App-informatie

- **Naam:** Dishloopr: restaurant zoeken
- **Subtitel:** Eten op gerecht in jouw stad
- **Bundle-ID:** com.dishloopr.app
- **SKU:** dishloopr-ios
- **Primaire taal:** Nederlands
- **Primaire categorie:** Eten en drinken
- **Secundaire categorie:** Reizen
- **Copyright:** 2026 Ayanne Investments B.V.
- **Prijs:** gratis, geen in-app aankopen
- **Beschikbaarheid:** Nederland (later België)

## URL's

- **Privacybeleid:** https://dishloopr.com/privacy
- **Support:** https://dishloopr.com/contact
- **Marketing:** https://dishloopr.com

## Trefwoorden

```
dish,dishloop,sushi,pizza,burger,ramen,halal,vegan,uiteten,eettent,diner,menukaart,kapsalon,shoarma
```

## Promotietekst

```
Zin in sushi, ramen of een goede burger? Zoek op het gerecht en zie meteen welke restaurants het op de kaart hebben, bij jou in de buurt.
```

## Beschrijving

```
Dishloopr vindt restaurants op het gerecht waar je zin in hebt. Geen eindeloze lijsten met keukens, maar direct de plekken die jouw gerecht echt op de menukaart hebben.

ZOEK OP GERECHT
Typ wat je wilt eten, van sushi en ramen tot roti, pizza of een halal burger. Dishloopr laat zien welke restaurants het serveren, met prijzen uit de menukaart waar we die hebben.

FILTER OP WAT JIJ BELANGRIJK VINDT
Kies je stad of heel Nederland en filter op sfeer, prijs en wat er nu open is. Zo vind je snel een plek die past bij je avond.

BIJ MIJ IN DE BUURT
Geef één keer toestemming voor je locatie en Dishloopr sorteert restaurants op afstand. Op de kaart zie je in één oogopslag wat er om de hoek zit.

LAAT JE VERRASSEN
Geen idee wat je wilt? Tik op Verras me of blader door onze collecties met gerechten en restaurants die we voor je hebben uitgezocht.

BEWAAR JE FAVORIETEN
Sla restaurants op, maak je eigen lijstjes en vind ze later snel terug.

VOOR RESTAURANTEIGENAARS
Heb je een restaurant? Claim je pagina gratis en houd je menukaart, openingstijden, foto's en contactgegevens zelf actueel. In je dashboard zie je hoe vaak gasten je pagina bekijken.

Dishloopr is gemaakt in Nederland. Vragen of ideeën? Stuur ons een bericht via dishloopr.com/contact.

OWNER PRO
Voor eigenaars is er Owner Pro, een automatisch verlengend abonnement per maand of per jaar via je Apple ID. Je ziet de prijs in de app voordat je koopt. Het abonnement verlengt automatisch, tenzij je het minstens 24 uur voor het einde van de periode opzegt in je Apple ID-instellingen.

Gebruiksvoorwaarden (EULA): https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Privacybeleid: https://dishloopr.com/privacy
```

## Wat is er nieuw (versie 1.0.1)

```
Het scherm zoomt niet meer in als je een gerecht of stad intypt. Verder kleine verbeteringen en nieuwe screenshots.
```

## Leeftijdsclassificatie (vragenlijst)

Alles "Geen", behalve:

- **Verwijzingen naar alcohol, tabak of drugs:** zelden/mild (menukaarten tonen wijn, bier en cocktails).
- **Door gebruikers gemaakte inhoud:** ja (reviews en foto's; AI-filter vooraf, meldknop per review, afhandeling via de Admin-inbox).
- **Onbeperkte webtoegang:** nee.

Verwachte uitkomst: 12+ (door de alcoholverwijzingen).

## App-privacy (vragenlijst "Gegevens verzameld")

Geen tracking: er worden geen gegevens gekoppeld aan gegevens van derden voor advertenties en niets wordt gedeeld met databrokers.

| Gegevenstype | Waarvoor | Gekoppeld aan gebruiker |
| --- | --- | --- |
| E-mailadres | Appfunctionaliteit (account) | Ja |
| Naam | Appfunctionaliteit (account, factuur eigenaar) | Ja |
| Fysiek adres | Appfunctionaliteit (factuurgegevens eigenaar) | Ja |
| Aankoopgeschiedenis | Appfunctionaliteit (pakketten eigenaar) | Ja |
| Precieze locatie | Appfunctionaliteit (bij mij in de buurt, alleen na toestemming) | Nee |
| Foto's of video's | Appfunctionaliteit (reviewfoto's, menu- en restaurantfoto's) | Ja |
| Andere door gebruiker gemaakte inhoud | Appfunctionaliteit (reviews) | Ja |
| Gebruikers-ID | Appfunctionaliteit | Ja |
| Zoekgeschiedenis | Analyse, Productpersonalisatie | Nee |
| Productinteractie | Analyse (Google Analytics na toestemming, anonieme tellers) | Nee |

Betalingen lopen via Stripe; Dishloopr ziet geen kaartgegevens, dus "Betaalgegevens" niet aanvinken.

## Reviewnotities voor Apple

```
Dishloopr helps people in the Netherlands find restaurants by dish. Guest features (search, filters, near me, map, restaurant pages) work without an account.

Restaurant owner features (dashboard, menu, opening hours, photos, statistics) need an owner account. Demo owner account with a claimed test restaurant:
E-mail: [IN TE VULLEN]
Password: [IN TE VULLEN]
After signing in, open the menu and tap Dashboard.

Paid visibility packages for restaurants (featured placement on dish pages, newsletter, events) are advertising services for businesses, sold to companies and used on the website and in the app alike. They are paid through Stripe in a browser sheet, not with In-App Purchase, because they are advertising services bought by businesses, not digital content or features for consumers.

User reviews are checked by an AI filter before they appear. Every review has a report button; reports reach our moderation inbox and are handled within 24 hours. Contact: via https://dishloopr.com/contact.

Location is only requested when the user taps "Bij mij in de buurt".
```

## Screenshots (iPhone met Dynamic Island, 1206 x 2622)

App Store Connect vraagt nu één set voor "iPhone with Dynamic Island (medium
display)" en schaalt die voor alle iPhones. Bestanden in
`docs/app-store/screenshots/`, staand, zonder alfakanaal. Elke screenshot is
een ruwe simulator-opname uit `raw/` (zonder cookiebalk, statusbalk 9:41) in een
oranje kader met kop; statusbalk, Dynamic Island en home-indicator vallen weg.
Maak ze opnieuw met `frame.py` (uitleg bovenin het script). De koppen tellen
mee in de App Store-zoekfunctie.

1. `01-home.png`: homepage met zoekbalk, stadkeuze en gerechtchips
2. `02-search.png`: zoekresultaten voor ramen
3. `03-kaart.png`: kaart met pizza in Amsterdam, gesorteerd op dichtstbij
4. `04-filters.png`: filterpaneel met Terras aan
5. `05-restaurant.png`: restaurantpagina met reserveren
6. `06-finder.png`: Restaurant Finder met Verras me en Food Match
7. `07-collections.png`: collecties
8. `08-eigenaren.png`: restaurant claimen (van dishloopr.com/claim op 402x874 @3x,
   met statusbalkruimte erbij gezet, want er was geen iOS-runtime)

## App Store Connect

- **Team:** Ayanne Investments B.V. (Team ID GZR6M245XL)
- **Apple ID van de app:** 6842865078
- **Leeftijd:** 13+ (berekend: alcohol zelden, door gebruikers gemaakte inhoud, advertenties)
- **Beschikbaar:** alleen Nederland; niet op Mac of Vision Pro
