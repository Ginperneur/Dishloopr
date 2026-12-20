// Checks the pure helpers of dish-review-ai (supabase/functions/_shared/dishReview.ts).
// Usage from the repo root: deno run --config supabase/tests/deno.json supabase/tests/dish-review.ts
import { parseVerdicts, reviewPrompt, splitDuplicates } from "../functions/_shared/dishReview.ts";

let ok = true;
const check = (label: string, got: unknown, want: unknown) => {
  const pass = JSON.stringify(got) === JSON.stringify(want);
  ok &&= pass;
  console.log(pass ? "PASS" : "FAIL", label, pass ? "" : `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
};

const open = [
  { id: "1", name: "Apfelstrüdel", price: null },
  { id: "2", name: "Dal shorba", price: null },
  { id: "3", name: "dal  shorba", price: null },
  { id: "4", name: "Cheeseburger", price: 20.25 },
  { id: "5", name: "Tosti ham en kaas", price: null },
];
const approved = [{ name: "Apfelstrudel", price: 4.75 }, { name: "Broodje cheeseburger", price: 20.25 }, { name: "Tosti ham", price: 7.25 }];
const { dup, rest } = splitDuplicates(open, approved);
check("duplicates of approved dishes and of earlier open items", dup.map((d) => [d.item.id, d.of]),
  [["1", "Apfelstrudel"], ["3", "Dal shorba"], ["4", "Broodje cheeseburger"]]);
check("the rest goes to the AI", rest.map((r) => r.id), ["2", "5"]);

const v = parseVerdicts(JSON.stringify({ items: [
  { i: 1, oordeel: "gerecht", reden: "Indiase linzensoep" },
  { i: 3, oordeel: "dubbel", van: "Tosti ham", reden: "zelfde" },
  { i: 2, oordeel: "goedkeuren", reden: "onbekend oordeel" },
  { i: 9, oordeel: "gerecht" },
] }), 3);
check("known verdict kept", v[0], { oordeel: "gerecht", reden: "Indiase linzensoep", van: null });
check("unknown verdict becomes twijfel", v[1].oordeel, "twijfel");
check("dubbel keeps the name it duplicates", [v[2].oordeel, v[2].van], ["dubbel", "Tosti ham"]);
check("broken answer: everything twijfel", parseVerdicts("geen json", 2).map((x) => x.oordeel), ["twijfel", "twijfel"]);

const p = reviewPrompt("Indicious", [], ["Dal shorba"]);
check("prompt numbers the items and says when nothing is approved yet", p.user.includes("1. Dal shorba") && p.user.includes("(nog niets)"), true);

Deno.exit(ok ? 0 : 1);
