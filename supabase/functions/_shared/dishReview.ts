// Pure helpers for dish-review-ai: which open dish suggestions are duplicates without asking the AI,
// the AI instruction, and reading its verdicts. Kept free of Supabase calls for supabase/tests/dish-review.ts.
import { sameDish } from "./menuImport.ts";

export type Verdict = "gerecht" | "dubbel" | "geen_gerecht" | "twijfel";
export type OpenItem = { id: string; name: string; price: number | null };
export type Known = { name: string; price: number | null };

/** Open items that match an approved dish or an earlier open item: duplicates, no AI needed. */
export function splitDuplicates(open: OpenItem[], approved: Known[]) {
  const dup: { item: OpenItem; of: string }[] = [];
  const rest: OpenItem[] = [];
  for (const item of open) {
    const hit = approved.find((a) => sameDish(a.name, a.price, item.name, item.price))
      ?? rest.find((r) => sameDish(r.name, r.price, item.name, item.price));
    if (hit) dup.push({ item, of: hit.name });
    else rest.push(item);
  }
  return { dup, rest };
}

export function reviewPrompt(restaurant: string, approved: string[], open: string[]) {
  const system = `Je beoordeelt namen die van de website van een restaurant zijn gehaald, voor Dishloopr (restaurants vinden op gerecht).
Geef per regel één oordeel:
- "gerecht": een echt gerecht dat een gast bij dit restaurant kan bestellen (voorgerecht, hoofdgerecht, nagerecht, lunchgerecht, borrelhap).
- "dubbel": hetzelfde gerecht als een gerecht dat al op Dishloopr staat of eerder in de lijst, alleen anders geschreven. Zet de naam in "van".
- "geen_gerecht": drank, los bijgerecht of extra zonder eigen naam (friet, rijst, saus, brood, toeslag), kopje of categorie, merk, zin of websitetekst, of iets dat niet bij dit restaurant past.
- "twijfel": als je het niet zeker weet.
Bij twijfel tussen "gerecht" en iets anders: kies "twijfel".
Geef ALLEEN JSON: {"items": [{"i": 1, "oordeel": "gerecht", "van": null, "reden": "korte uitleg"}]}`;
  const user = `Restaurant: ${restaurant}
Al op Dishloopr:
${approved.length ? approved.map((n) => `- ${n}`).join("\n") : "(nog niets)"}

Te beoordelen:
${open.map((n, i) => `${i + 1}. ${n}`).join("\n")}`;
  return { system, user };
}

const VERDICTS = new Set<Verdict>(["gerecht", "dubbel", "geen_gerecht", "twijfel"]);

/** One verdict per open item, in order; anything missing or malformed counts as "twijfel". */
export function parseVerdicts(content: string, count: number): { oordeel: Verdict; reden: string; van: string | null }[] {
  const out = Array.from({ length: count }, () => ({ oordeel: "twijfel" as Verdict, reden: "Geen oordeel van AI", van: null as string | null }));
  let items: unknown;
  try { items = JSON.parse(content)?.items; } catch { return out; }
  if (!Array.isArray(items)) return out;
  for (const it of items) {
    const i = Number(it?.i) - 1;
    if (!Number.isInteger(i) || i < 0 || i >= count || !VERDICTS.has(it.oordeel)) continue;
    out[i] = {
      oordeel: it.oordeel,
      reden: String(it.reden ?? "").slice(0, 200),
      van: typeof it.van === "string" && it.van.trim() ? it.van.trim().slice(0, 120) : null,
    };
  }
  return out;
}
