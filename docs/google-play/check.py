"""Checks the Play listing limits and forbidden dashes in docs/google-play/listing.md."""
import re
import sys
from pathlib import Path

text = Path(__file__).with_name("listing.md").read_text(encoding="utf-8")
blocks = re.findall(r"\*\*([^*\n]+)\*\*[^\n]*\n\n```\n(.*?)\n```", text, re.S)
limits = {"App-naam": 30, "Korte beschrijving": 80, "Volledige beschrijving": 4000, "Release-opmerkingen": 500}
ok = True
for label, body in blocks:
    limit = next((v for k, v in limits.items() if label.startswith(k)), None)
    if limit is None:
        continue
    passed = len(body) <= limit and not re.search("[–—]", body)
    ok &= passed
    print("PASS" if passed else "FAIL", f"{label}: {len(body)}/{limit}")
sys.exit(0 if ok else 1)
