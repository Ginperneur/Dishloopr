# Checks the App Store limits in listing.md. Usage: python3 docs/app-store/check.py
import pathlib, re, sys

text = pathlib.Path(__file__).with_name("listing.md").read_text()
field = lambda label: re.search(rf"\*\*{label}:\*\* (.+)", text).group(1).strip()
block = lambda heading: re.search(rf"## {heading}[^\n]*\n+```\n(.*?)\n```", text, re.S).group(1)

name, subtitle = field("Naam"), field("Subtitel")
keywords, promo, desc, new = block("Trefwoorden"), block("Promotietekst"), block("Beschrijving"), block("Wat is er nieuw")
checks = [
    ("naam <= 30", len(name) <= 30, len(name)),
    ("subtitel <= 30", len(subtitle) <= 30, len(subtitle)),
    ("trefwoorden <= 100 bytes", len(keywords.encode()) <= 100, len(keywords.encode())),
    ("trefwoorden zonder spaties", " " not in keywords, None),
    ("promotietekst <= 170", len(promo) <= 170, len(promo)),
    ("beschrijving <= 4000", len(desc) <= 4000, len(desc)),
    ("wat is er nieuw <= 4000", len(new) <= 4000, len(new)),
]
title_words = set(re.findall(r"\w+", f"{name} {subtitle}".lower()))
repeats = sorted(title_words & set(keywords.split(",")))
checks.append(("geen woorden dubbel met naam/subtitel", not repeats, repeats or None))
visible = "\n".join([name, subtitle, keywords, promo, desc, new])
checks.append(("geen gedachtestreepjes", not re.search("[–—]", visible), None))
ok = True
for label, passed, info in checks:
    ok &= passed
    print("PASS" if passed else "FAIL", label, "" if info is None else info)
sys.exit(0 if ok else 1)
