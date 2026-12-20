// Checks the pure helpers behind menu uploads (parse-menu-pdf, parse-menu-image) and admin-automation.
// Usage from the repo root: deno run --config supabase/tests/deno.json supabase/tests/menu-import.ts
import { dishKey, dishSlug, parseMenuDishes, sameDish } from "../functions/_shared/menuImport.ts";

let ok = true;
const check = (label: string, got: unknown, want: unknown) => {
  const pass = JSON.stringify(got) === JSON.stringify(want);
  ok &&= pass;
  console.log(pass ? "PASS" : "FAIL", label, pass ? "" : `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
};

// Spellings that slipped through as duplicates at Brasserie De Buurman (20-12-2026).
const same: [string, string][] = [
  ["Apfelstrüdel", "Apfelstrudel"],
  ["Uitsmijter naturel", "Uitsmijter  naturel"],
  ["Uitsmijter (3 eieren) naturel", "Uitsmijter naturel"],
  ["Tosti ham óf kaas", "Tosti ham of kaas"],
  ["Sandwich Tonijnsalade + toebehoren", "Sandwich Tonijnsalade"],
  ["Maaltijdsalade Tonijn tataki ponzu (citrus soja)", "Maaltijdsalade tonijn tataki ponzu"],
  ["Runderentrecôte", "runderentrecote"],
];
for (const [a, b] of same) check(`same dish: ${a} / ${b}`, dishKey(a), dishKey(b));
check("ham of kaas is not ham en kaas", dishKey("Tosti ham of kaas") === dishKey("Tosti ham en kaas"), false);
check("Sandwich is not Sandwich Gehaktbal", dishKey("Sandwich") === dishKey("Sandwich Gehaktbal"), false);

check("same price, one name inside the other", sameDish("Broodje cheeseburger", 20.25, "Cheeseburger", 20.25), true);
check("same name, prices differ or missing", sameDish("Rundvlees kroketten", 10.5, "rundvlees kroketten", null), true);
check("inside, but another price", sameDish("Tosti ham", 7.25, "Tosti ham en kaas", 7.75), false);
check("inside, but no price to compare", sameDish("Cheeseburger", null, "Broodje cheeseburger", 20.25), false);
check("same price, only part of a word", sameDish("Kip", 25, "Kipsate", 25), false);
check("same price, other dish", sameDish("Zalmfilet", 29.25, "Kabeljauwfilet", 29.25), false);

check("slug keeps accented letters", dishSlug("Apfelstrüdel"), "apfelstrudel");
check("slug of a name with brackets", dishSlug("Mixed grill (4 stukken vlees)"), "mixed-grill-4-stukken-vlees");

const parsed = parseMenuDishes(`Hier is de kaart:
[{"name": "SPARERIBS", "price": 19.75, "section": "Hoofdgerechten Vlees", "description": "", "confidence": 0.95},
 {"name": "Soep", "price": "8,50", "section": null, "confidence": 3},
 {"name": "Apfelstrüdel", "price": "v.a. 4.75", "confidence": 0.9},
 {"name": "x", "price": 2}, {"price": 4}]`);
check("name in sentence case, price and section kept, empty description dropped", parsed[0],
  { name: "Spareribs", price: 19.75, section: "Hoofdgerechten Vlees", description: null, confidence: 0.95 });
check("price with comma, out-of-range confidence falls back", [parsed[1].price, parsed[1].confidence], [8.5, 0.7]);
check("unreadable price becomes null", parsed[2].price, null);
check("entries without a usable name are dropped", parsed.length, 3);

let threw = false;
try { parseMenuDishes("geen gerechten gevonden"); } catch { threw = true; }
check("answer without JSON array is an error", threw, true);

Deno.exit(ok ? 0 : 1);
