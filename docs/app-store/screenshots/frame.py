# Zet de ruwe simulator-opnames uit raw/ in een App Store-kader (kop, geen statusbalk of Dynamic Island).
# Gebruik: python3 frame.py raw out && render elke out/*.html met headless Chrome:
#   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars \
#     --allow-file-access-from-files --force-device-scale-factor=1 --window-size=1206,2622 \
#     --virtual-time-budget=8000 --screenshot=01-home.png "file://$PWD/out/01-home.html"
import pathlib, sys
src, out = pathlib.Path(sys.argv[1]).resolve(), pathlib.Path(sys.argv[2])
out.mkdir(exist_ok=True)
shots = [
  ("01-home", "Zoek op gerecht,<br>niet op restaurant", "Van pizza tot ramen, in jouw stad"),
  ("02-search", "Zie meteen wie jouw<br>gerecht serveert", "Filter op stad, prijs en sfeer"),
  ("03-kaart", "Zie wat er om<br>de hoek zit", "Gesorteerd op afstand, op de kaart"),
  ("04-filters", "Filter op wat<br>jij belangrijk vindt", "Terras, vegan, halal, prijs en sfeer"),
  ("05-restaurant", "Bel, reserveer of<br>plan je route", "Alles over het restaurant op één plek"),
  ("06-finder", "Geen idee wat<br>je wilt eten?", "Laat je verrassen of swipe met vrienden"),
  ("07-collections", "De beste plekken<br>per gerecht", "Gekozen op wat gasten erover zeggen"),
  ("08-eigenaren", "Heb je zelf<br>een restaurant?", "Claim je pagina gratis"),
]
# Bronbeeld 1206x2622: bovenste 175px (statusbalk + Dynamic Island) en
# onderste 122px (home-indicator) vallen weg.
for name, title, sub in shots:
    (out / f"{name}.html").write_text(f"""<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@500&family=Bricolage+Grotesque:wght@700&display=block">
<style>
html,body{{margin:0;width:1206px;height:2622px;overflow:hidden;background:#F26522}}
h1{{position:absolute;top:150px;left:0;right:0;margin:0;text-align:center;color:#fff;
 font:700 104px/1.08 'Bricolage Grotesque',sans-serif;letter-spacing:-1px}}
p{{position:absolute;top:410px;left:90px;right:90px;margin:0;text-align:center;color:#FFE6D6;
 font:500 44px/1.3 'DM Sans',sans-serif}}
.phone{{position:absolute;top:560px;left:98px;width:1010px;height:1947px;border-radius:64px;
 overflow:hidden;box-shadow:0 30px 80px rgba(80,25,0,.35);background:#F7F4F1}}
.phone img{{width:1010px;margin-top:-146.6px;display:block}}
</style></head><body><h1>{title}</h1><p>{sub}</p>
<div class="phone"><img src="file://{src}/{name}.png"></div></body></html>""")
