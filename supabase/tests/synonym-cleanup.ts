// Checks that a model answer can only remove candidate synonyms of the dish, and that blocked words always go.
// Usage from the repo root: deno run --config supabase/tests/deno.json supabase/tests/synonym-cleanup.ts
import { judgeSynonyms, keptSynonyms, parseRemovals } from "../functions/_shared/synonymCleanup.ts";

let ok = true;
const check = (label: string, got: unknown, want: unknown) => {
  const pass = JSON.stringify(got) === JSON.stringify(want);
  ok &&= pass;
  console.log(pass ? "PASS" : "FAIL", label, pass ? "" : `kreeg ${JSON.stringify(got)}, verwacht ${JSON.stringify(want)}`);
};

check("carpaccio verliest pizza en tomaat, houdt rundercarpaccio",
  keptSynonyms(["pizza", "rundercarpaccio", "Tomaat"], ["pizza", "tomaat"]), ["rundercarpaccio"]);
check("margherita houdt pizza als het model niets weghaalt", keptSynonyms(["pizza", "pizza margherita"], []), ["pizza", "pizza margherita"]);
check("verzonnen woorden van het model voegen niets toe", keptSynonyms(["pizza"], ["lasagne"]), ["pizza"]);

const parsed = parseRemovals('```json\n{"results":[{"i":1,"remove":["pizza",7]},{"i":9,"remove":["x"]},{"i":2,"remove":"kaas"}]}\n```', 3);
check("alleen geldige nummers en lijsten tellen", [...parsed], [[1, ["pizza"]]]);
check("geen JSON geeft geen oordeel", [...parseRemovals("sorry", 3)], []);

// judgeSynonyms with a stubbed model: it tries to remove a candidate, a non-candidate and an invented word.
const realFetch = globalThis.fetch;
globalThis.fetch = () => Promise.resolve(new Response(JSON.stringify({ choices: [{ message: { content:
  '{"results":[{"i":1,"remove":["pizza","rundercarpaccio","lasagne"]}]}' } }] })));
const verdicts = await judgeSynonyms({ provider: "google", url: "http://x", key: "k", model: "m" }, [
  { id: "a", name: "carpaccio", synonyms: ["pizza", "rundercarpaccio", "tomaat", "beef carpaccio"], candidates: ["pizza"], blocked: ["tomaat"] },
  { id: "b", name: "Healthy salade", synonyms: ["kaas", "healthy salad"], candidates: [], blocked: ["kaas"] },
  { id: "c", name: "margherita", synonyms: ["pizza"], candidates: ["pizza"], blocked: [] },
]);
globalThis.fetch = realFetch;
check("model haalt alleen eigen kandidaten weg, blokkeerlijst gaat altijd",
  verdicts.map(v => [v.id, v.keep, v.remove]),
  [["a", ["rundercarpaccio", "beef carpaccio"], ["pizza", "tomaat"]], ["b", ["healthy salad"], ["kaas"]]]);
check("gerecht zonder oordeel van het model blijft onbeoordeeld (margherita)", verdicts.some(v => v.id === "c"), false);

if (!ok) Deno.exit(1);
