# Google Play-vermelding Dishloopr (Android, Nederlands)

Bron voor Play Console. Lengtes controleren: `python3 docs/google-play/check.py`.
Beelden opnieuw maken: `node scripts/play-assets.mjs`. Geen gedachtestreepjes in zichtbare tekst.

## App maken

- **App-naam:** Dishloopr: restaurant zoeken
- **Standaardtaal:** Nederlands (nl-NL)
- **App of game:** App
- **Gratis of betaald:** Gratis
- **Pakketnaam:** com.dishloopr.app (volgt uit de eerste .aab)

## Hoofdvermelding in de winkel

**App-naam** (max 30):

```
Dishloopr: restaurant zoeken
```

**Korte beschrijving** (max 80):

```
Zoek restaurants op het gerecht waar je zin in hebt, bij jou in de buurt.
```

**Volledige beschrijving** (max 4000):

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
Heb je een restaurant? Claim je pagina gratis en houd je menukaart, openingstijden, foto's en contactgegevens zelf actueel. In je dashboard zie je hoe vaak gasten je pagina bekijken. Met Owner Pro, een abonnement per maand of per jaar via Google Play, krijg je uitgebreide statistieken en extra mogelijkheden voor je pagina.

Dishloopr is gemaakt in Nederland. Vragen of ideeën? Stuur ons een bericht via dishloopr.com/contact.
```

## Beelden (map `docs/google-play/`)

| Veld | Bestand | Formaat |
| --- | --- | --- |
| App-icoon | `icon-512.png` | 512 x 512, zonder alfa |
| Feature graphic | `feature-graphic.png` | 1024 x 500, zonder alfa |
| Telefoonscreenshots | `screenshots/01-home.png` t/m `04-collections.png` | 1206 x 2412 |

Geen video, geen tablet- of Chromebook-screenshots (de app is alleen voor telefoons, staand).

## Winkelinstellingen

- **Categorie:** Eten en drinken
- **Tags:** Restaurants, Eten zoeken, Lokale gids (kies wat Play aanbiedt)
- **E-mailadres:** info@ayanne-inv.com
- **Website:** https://dishloopr.com
- **Telefoon:** leeg laten (optioneel)

## App-inhoud (Beleid > App-inhoud)

**Privacybeleid:** `https://dishloopr.com/privacy`

**App-toegang:** "Alle of sommige functies zijn beperkt".
Instructienaam: `Eigenaarsdashboard`

```
Gasten kunnen alles zonder account gebruiken: zoeken, filters, bij mij in de buurt, kaart en restaurantpagina's.
Het eigenaarsdashboard vraagt een eigenaarsaccount met een geclaimd testrestaurant.
1. Open het menu (rechtsboven) en tik op Inloggen.
2. Log in met het e-mailadres en wachtwoord hieronder.
3. Open het menu en tik op Dashboard.
```

Gebruikersnaam en wachtwoord: het demo-eigenaarsaccount (zelf invullen).

**Advertenties:** Nee, mijn app bevat geen advertenties.

**Contentclassificatie (IARC):**
- E-mailadres: info@ayanne-inv.com
- Categorie: "Alle andere app-typen" (referentie, nieuws of educatief valt hier niet onder)
- Geweld, seksualiteit, taal, gokken, angst: Nee
- Alcohol, tabak of drugs: Ja, verwijzingen (menukaarten tonen wijn, bier en cocktails); niet aangemoedigd, geen verkoop
- Gebruikers kunnen met elkaar communiceren of content delen: Ja (reviews en foto's; AI-filter vooraf, meldknop per review, moderatie binnen 24 uur)
- Gebruikers kunnen hun locatie delen met andere gebruikers: Nee
- Digitale aankopen: Ja (Owner Pro-abonnement voor restauranteigenaars)
- Webbrowser of zoekmachine: Nee

**Doelgroep en content:** alleen 18 jaar en ouder. App spreekt kinderen niet aan: Nee.

**Nieuwsapp:** Nee. **Overheidsapp:** Nee. **Financiële functies:** Mijn app biedt geen financiële functies. **Gezondheid:** Geen gezondheidsfuncties. **Gegevensbescherming voor kinderen / COVID / VPN / Volledig scherm-intent / Achtergrondlocatie:** niet van toepassing.

**Geavanceerde beveiliging / Machtigingen voor locatie:** alleen locatie op de voorgrond, gevraagd na een tik op "Bij mij in de buurt".

## Gegevensveiligheid (Beleid > App-inhoud > Gegevensveiligheid)

Algemeen:
- Verzamelt of deelt de app gegevens van de vereiste typen? **Ja**
- Alle gegevens versleuteld tijdens overdracht? **Ja**
- Manier om verwijdering van gegevens aan te vragen? **Ja**: in de app via Account > Account verwijderen, en op het web.
- URL voor accountverwijdering: `https://dishloopr.com/account` (inloggen, dan Account verwijderen). Wie niet meer kan inloggen, mailt via https://dishloopr.com/contact.
- Delen met derden: **Nee** (Supabase, Google Analytics, Google Play en Stripe zijn dienstverleners; dat telt bij Google niet als delen).

Verzamelde gegevens (alle: verzameld, niet gedeeld, niet tijdelijk verwerkt):

| Play-categorie | Gegevenstype | Verplicht of optioneel | Doel |
| --- | --- | --- | --- |
| Locatie | Precieze locatie | Optioneel | App-functionaliteit |
| Persoonsgegevens | Naam | Optioneel (alleen account) | App-functionaliteit, Accountbeheer |
| Persoonsgegevens | E-mailadres | Optioneel (alleen account) | App-functionaliteit, Accountbeheer, Communicatie van ontwikkelaar |
| Persoonsgegevens | Gebruikers-ID's | Optioneel (alleen account) | App-functionaliteit, Accountbeheer |
| Persoonsgegevens | Adres | Optioneel (factuurgegevens eigenaar) | App-functionaliteit |
| Financiële gegevens | Aankoopgeschiedenis | Optioneel (eigenaren) | App-functionaliteit |
| Foto's en video's | Foto's | Optioneel (reviews, menu- en restaurantfoto's) | App-functionaliteit |
| App-activiteit | App-interacties | Optioneel (na cookietoestemming) | Analyse |
| App-activiteit | Zoekgeschiedenis in app | Optioneel | Analyse, Personalisatie |
| App-activiteit | Andere door gebruikers gegenereerde content | Optioneel (reviews) | App-functionaliteit |

Niet aanvinken: betaalgegevens (Google Play en Stripe verwerken die, Dishloopr ziet ze niet), contacten, berichten, agenda, gezondheid, audio, bestanden, apparaat-ID's, crashlogs.

## Release 1.0

**Releasenaam:** `1.0`

**Release-opmerkingen** (nl-NL, max 500):

```
<nl-NL>
De eerste versie van Dishloopr voor Android. Zoek restaurants op gerecht, filter op stad, sfeer en prijs, en vind plekken bij jou in de buurt.
</nl-NL>
```

**Landen:** Nederland.
