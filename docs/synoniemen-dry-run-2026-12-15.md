# Dry run synoniemen opschonen (15 december 2026)

50 verdachte gerechten, niets in de database gewijzigd. Model: `gemini-3.8-flash`. Verbruik: 2137 tokens in, 972 tokens uit.

Steekproef: 8 bekende gevallen (carpaccio, margherita, tonno, calzone, hamburger, california roll) plus 42 willekeurige verdachte gerechten.

| | Aantal synoniemen |
|---|---|
| Weg via blokkeerlijst (los ingrediënt of los woord, zonder model) | 43 |
| Weg volgens model (naam van een ander gerecht dat dit gerecht niet is) | 118 |
| Blijft na beoordeling door model | 117 |
| Niet beoordeeld, blijft ongemoeid | 226 |

Alleen synoniemen die op de blokkeerlijst staan of exact de naam van een ander gerecht zijn worden beoordeeld. Alle andere synoniemen blijven staan.

## Broodje carpaccio

- **Weg (blokkeerlijst):** broodje, sandwich, truffelmayonaise, parmezaanse kaas, rucola
- **Weg (model):** broodje ossenhaas, carpaccio, broodje oude kaas, rundercarpaccio, ciabatta carpaccio, panini carpaccio, huisgemaakte carpaccio, carpaccio op landbrood, pistolet carpaccio, carpaccio bol, luxe broodje carpaccio, landbrood carpaccio, carpaccio focaccia, panino carpaccio, stokbrood carpaccio, focaccia carpaccio
- **Blijft (beoordeeld):** broodje carpaccio, carpaccio sandwich, carpaccio broodje, sandwich carpaccio, broodje rundercarpaccio, rundercarpaccio broodje, brood met carpaccio, rundercarpaccio sandwich, carpaccio op brood
- Ongemoeid: 32 andere synoniemen

## Pizza margherita

- **Weg (blokkeerlijst):** tomaat, mozzarella, kaas
- **Weg (model):** buffelmozzarella, oregano, san marzano tomatensaus, basilicum, vegan pizza, kinderpizza margherita, kinder pizza
- **Blijft (beoordeeld):** pizza, margherita, margherita pizza, pizza margharita, pizza margherita, pizza margarita, margarita, margaritha, margarita pizza
- Ongemoeid: 32 andere synoniemen

## tonno

- **Weg (blokkeerlijst):** tomaat, mozzarella, olijven, rucola, tomatensaus, ui
- **Weg (model):** pasta tonno, spaghetti tonno, penne tonno, tagliatelle tonno, tonijn, tonijnsteak, panini tonno, kappertjes, oregano, tonijnsalade, insalata di tonno, gegrilde tonijn
- **Blijft (beoordeeld):** pizza, pizza tonno, pizza tonijn
- Ongemoeid: 14 andere synoniemen

## margherita

- **Weg (blokkeerlijst):** tomaat, mozzarella, tomatensaus
- **Weg (model):** oregano
- **Blijft (beoordeeld):** pizza, pizza margherita, margarita
- Ongemoeid: 5 andere synoniemen

## Calzone

- **Weg (blokkeerlijst):** tomaat, mozzarella, champignons, kaas, paprika, ui
- **Weg (model):** ham, salami, artisjok, gegrilde groenten, rode ui, calzone classico, calzone speciaal, calzone shoarma
- **Blijft (beoordeeld):** dubbelgevouwen pizza, pizza calzone, dubbelgeslagen pizza, gevulde pizza, calzone, calzone pizza
- Ongemoeid: 16 andere synoniemen

## California roll

- **Weg (blokkeerlijst):** komkommer
- **Weg (model):** krab roll, japanse ei, avocado, avocado roll, krab, mayo, masago
- **Blijft (beoordeeld):** california rol, sushi roll, california maki, sushi california, krab avocado rol, uramaki california, california uramaki, cali roll
- Ongemoeid: 12 andere synoniemen

## Hamburger

- **Weg (blokkeerlijst):** geen
- **Weg (model):** halal burgers, mini hamburger, hamburger schotel, cheeseburger, burger met friet, ossenhaas burger, angus burger, black angus hamburger, kindermenu hamburger, hamburger met friet, grill burger, hamburgerschotel
- **Blijft (beoordeeld):** burger, burgers, rundvleesburger, broodje hamburger, hamburger, classic hamburger, beefburger, runderburger, beef burger, hamburgers, rundvlees burger, klassieke burger, classic burger
- Ongemoeid: 11 andere synoniemen

## carpaccio

- **Weg (blokkeerlijst):** broodje, parmezaanse kaas, citroen, rucola, pijnboompitten, truffelmayonaise, pesto, tomatensaus, mozzarella, voorgerecht
- **Weg (model):** carpaccio met truffelmayonaise, carpaccio met parmezaan, broodje carpaccio, ossenhaas, ossenhaas carpaccio, carpaccio van ossenhaas, pijnboompitjes, carpaccio met pestodressing, thaise basilicum, sandwich carpaccio, pizza, carpaccio truffel, runderlende, mini carpaccio, carpaccio sandwich, argentijnse carpaccio, tenderloin carpaccio, brood met carpaccio, carpaccio balsamico, carpaccio met truffelmayo, carpaccio van weiderund, carpaccio van runderhaas, carpaccio van runderlende, carpaccio truffelmayo
- **Blijft (beoordeeld):** rundercarpaccio, carpaccio van rundvlees, rundvlees carpaccio, runder carpaccio, beef carpaccio, carpaccio van rund, klassieke carpaccio, carpaccio, carpaccio di manzo, dungesneden rundvlees, voorgerecht carpaccio, italiaanse carpaccio
- Ongemoeid: 50 andere synoniemen

## Scrambled tofu baguet

- **Weg (blokkeerlijst):** geen
- **Weg (model):** geen
- **Blijft (beoordeeld):** broodje tofu
- Ongemoeid: 2 andere synoniemen

## Cha siuw

- **Weg (blokkeerlijst):** geen
- **Weg (model):** geen
- **Blijft (beoordeeld):** cha siu, geroosterd varkensvlees, char siu
- Ongemoeid: 1 andere synoniemen

## American wrap

- **Weg (blokkeerlijst):** tomaat
- **Weg (model):** rode ui, salsasaus, cheddar kaas
- **Blijft (beoordeeld):** wrap
- Ongemoeid: 1 andere synoniemen

## Kipsate

- **Weg (blokkeerlijst):** geen
- **Weg (model):** gemarineerde kipfilet, satesaus, kroepoek, friet
- **Blijft (beoordeeld):** kipsaté, kip saté, saté, kip sate, satay kai, saté ajam
- Ongemoeid: 2 andere synoniemen

## Koolsla

- **Weg (blokkeerlijst):** bijgerecht
- **Weg (model):** geen
- **Blijft (beoordeeld):** coleslaw, salade
- Ongemoeid: 0 andere synoniemen

## Pistache en amandel basque met frambozensaus, champagne sorbet en roos-saffraanmousse

- **Weg (blokkeerlijst):** dessert
- **Weg (model):** geen
- **Blijft (beoordeeld):** geen
- Ongemoeid: 2 andere synoniemen

## Chicken classic

- **Weg (blokkeerlijst):** geen
- **Weg (model):** krokante kipburger
- **Blijft (beoordeeld):** kipburger, chicken burger
- Ongemoeid: 3 andere synoniemen

## Quiche & pompoensoep

- **Weg (blokkeerlijst):** geen
- **Weg (model):** quiche, pompoensoep
- **Blijft (beoordeeld):** geen
- Ongemoeid: 1 andere synoniemen

## Prosciutto toscano con mozzarella di bufala

- **Weg (blokkeerlijst):** geen
- **Weg (model):** geen
- **Blijft (beoordeeld):** prosciutto e mozzarella
- Ongemoeid: 1 andere synoniemen

## Yone kimbab

- **Weg (blokkeerlijst):** geen
- **Weg (model):** geen
- **Blijft (beoordeeld):** zalm kimbap
- Ongemoeid: 0 andere synoniemen

## Tarama me pita

- **Weg (blokkeerlijst):** geen
- **Weg (model):** geen
- **Blijft (beoordeeld):** taramasalata
- Ongemoeid: 1 andere synoniemen

## Borani mast o bademjan

- **Weg (blokkeerlijst):** geen
- **Weg (model):** geen
- **Blijft (beoordeeld):** borani mast o bademjoon, borani bademjan
- Ongemoeid: 2 andere synoniemen

## Carpaccio lab26

- **Weg (blokkeerlijst):** geen
- **Weg (model):** bresaola
- **Blijft (beoordeeld):** rundercarpaccio
- Ongemoeid: 1 andere synoniemen

## Pizza quattro stagione speciale

- **Weg (blokkeerlijst):** geen
- **Weg (model):** geen
- **Blijft (beoordeeld):** quattro stagioni speciale
- Ongemoeid: 0 andere synoniemen

## Satékroketten met brood

- **Weg (blokkeerlijst):** geen
- **Weg (model):** geen
- **Blijft (beoordeeld):** saté kroketten
- Ongemoeid: 1 andere synoniemen

## Risotto con funghi

- **Weg (blokkeerlijst):** geen
- **Weg (model):** geen
- **Blijft (beoordeeld):** champignon risotto, champignonrisotto, risotto ai funghi
- Ongemoeid: 2 andere synoniemen

## Selectie kazen van het kaasatelier

- **Weg (blokkeerlijst):** dessert
- **Weg (model):** geen
- **Blijft (beoordeeld):** kazen, kaasplateau, kaasplank
- Ongemoeid: 1 andere synoniemen

## Es teler

- **Weg (blokkeerlijst):** geen
- **Weg (model):** geen
- **Blijft (beoordeeld):** fruitcocktail
- Ongemoeid: 1 andere synoniemen

## 1890 burger

- **Weg (blokkeerlijst):** geen
- **Weg (model):** geen
- **Blijft (beoordeeld):** burger, black angus burger
- Ongemoeid: 1 andere synoniemen

## Steak acapulco

- **Weg (blokkeerlijst):** geen
- **Weg (model):** kogelbiefstuk
- **Blijft (beoordeeld):** geen
- Ongemoeid: 1 andere synoniemen

## Carpaccio di vitello tonnato

- **Weg (blokkeerlijst):** geen
- **Weg (model):** geen
- **Blijft (beoordeeld):** vitello tonnato
- Ongemoeid: 1 andere synoniemen

## Pannenkoek blauwe bessen met honing en kaneel

- **Weg (blokkeerlijst):** geen
- **Weg (model):** geen
- **Blijft (beoordeeld):** blueberry pancake
- Ongemoeid: 1 andere synoniemen

## Dame blanche taartje

- **Weg (blokkeerlijst):** geen
- **Weg (model):** dame blanche
- **Blijft (beoordeeld):** geen
- Ongemoeid: 1 andere synoniemen

## Gebakken feta in de oven

- **Weg (blokkeerlijst):** geen
- **Weg (model):** geen
- **Blijft (beoordeeld):** feta fourno
- Ongemoeid: 1 andere synoniemen

## Nibbits

- **Weg (blokkeerlijst):** geen
- **Weg (model):** geen
- **Blijft (beoordeeld):** chips
- Ongemoeid: 1 andere synoniemen

## Pizza la costa

- **Weg (blokkeerlijst):** geen
- **Weg (model):** pizza van het huis
- **Blijft (beoordeeld):** geen
- Ongemoeid: 1 andere synoniemen

## Kalfs ribs met zwarte peper

- **Weg (blokkeerlijst):** geen
- **Weg (model):** zwarte peper
- **Blijft (beoordeeld):** kalfsribs
- Ongemoeid: 0 andere synoniemen

## Pizza quatro quesos

- **Weg (blokkeerlijst):** geen
- **Weg (model):** geen
- **Blijft (beoordeeld):** pizza quattro formaggi
- Ongemoeid: 2 andere synoniemen

## Spaghetti al bolognese

- **Weg (blokkeerlijst):** geen
- **Weg (model):** geen
- **Blijft (beoordeeld):** spaghetti bolognese
- Ongemoeid: 0 andere synoniemen

## Salade di feta

- **Weg (blokkeerlijst):** geen
- **Weg (model):** salade met geitenkaas
- **Blijft (beoordeeld):** fetasalade
- Ongemoeid: 0 andere synoniemen

## Krokante chilisaus

- **Weg (blokkeerlijst):** krokant
- **Weg (model):** geen
- **Blijft (beoordeeld):** chilisaus
- Ongemoeid: 0 andere synoniemen

## Chicken lemon coriander soup

- **Weg (blokkeerlijst):** geen
- **Weg (model):** geen
- **Blijft (beoordeeld):** kippensoep
- Ongemoeid: 1 andere synoniemen

## Kindermenu huisgemaakte bio-friet met appelmoes & kipnuggets

- **Weg (blokkeerlijst):** geen
- **Weg (model):** friet, kipnuggets, appelmoes
- **Blijft (beoordeeld):** kindermenu
- Ongemoeid: 0 andere synoniemen

## Dimsum box

- **Weg (blokkeerlijst):** geen
- **Weg (model):** geen
- **Blijft (beoordeeld):** dim sum box
- Ongemoeid: 2 andere synoniemen

## Classic bbq burger

- **Weg (blokkeerlijst):** geen
- **Weg (model):** cheeseburger
- **Blijft (beoordeeld):** bbq burger, rundvleesburger
- Ongemoeid: 0 andere synoniemen

## Kerstgourmet

- **Weg (blokkeerlijst):** geen
- **Weg (model):** geen
- **Blijft (beoordeeld):** gourmetten
- Ongemoeid: 1 andere synoniemen

## California classic

- **Weg (blokkeerlijst):** geen
- **Weg (model):** geen
- **Blijft (beoordeeld):** smashburger, burger, rundvleesburger
- Ongemoeid: 0 andere synoniemen

## Pizza crema al mascarpone rosso

- **Weg (blokkeerlijst):** pijnboompitten
- **Weg (model):** mascarpone, pastrami, veldsla, geitenkaas
- **Blijft (beoordeeld):** geen
- Ongemoeid: 7 andere synoniemen

## Iberico fingers

- **Weg (blokkeerlijst):** geen
- **Weg (model):** iberico
- **Blijft (beoordeeld):** geen
- Ongemoeid: 1 andere synoniemen

## Nagerechtenbuffet

- **Weg (blokkeerlijst):** dessert
- **Weg (model):** geen
- **Blijft (beoordeeld):** toetjesbuffet, dessertbuffet
- Ongemoeid: 0 andere synoniemen

## Pizza carne

- **Weg (blokkeerlijst):** tomaat, kaas
- **Weg (model):** pizza ossenhaas, gehakt pizza
- **Blijft (beoordeeld):** pizza vlees
- Ongemoeid: 8 andere synoniemen

## Healthy salade

- **Weg (blokkeerlijst):** geen
- **Weg (model):** gegratineerde geitenkaas, rode ui, gegrilde groenten, honing
- **Blijft (beoordeeld):** salade
- Ongemoeid: 2 andere synoniemen
