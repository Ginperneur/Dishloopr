// Cleans polluted dishes.synonyms. Only suspect synonyms are touched: words on the blocklist go
// without a model, and a cheap model judges the synonyms that are also the name of another dish
// ("pizza" on carpaccio goes, "pizza" on margherita stays). Everything else is left alone, and this
// module makes sure the result can only ever remove synonyms that were already there.
import type { AiChatTarget } from "./aiChat.ts";

/** candidates: synonyms that are another dish's name. blocked: synonyms on the blocklist. */
export interface SynonymDish { id: string; name: string; synonyms: string[]; candidates: string[]; blocked: string[] }
export interface SynonymVerdict extends SynonymDish { keep: string[]; remove: string[] }

// Dry run of 15-12-2026: the flash-lite model dropped "pizza" from tonno and "wrap" from American wrap;
// this one got those right. With our own Google key the name resolves to gemini-3.8-flash (see aiChat.ts).
export const SYNONYM_MODEL = "google/gemini-2.5-flash";

export const SYNONYM_PROMPT = `You check search synonyms for dishes on a Dutch restaurant platform.
A synonym makes the dish show up when someone searches exactly that word. For each dish you get candidate synonyms that are also the name of another dish. Decide which candidates to REMOVE.

Ask for each candidate: "Is <dish> the same thing as <candidate>, or a kind of <candidate>?"

KEEP when the answer is yes:
- same dish under another name, spelling or translation (patat for friet, rundercarpaccio for carpaccio, kipsaté for kip sate);
- the dish is a kind of the candidate (margherita is a pizza, tonno is a pizza, california roll is sushi, cheeseburger is a burger, broodje carpaccio is a broodje, tomatensoep is a soep).

REMOVE when the answer is no:
- an ingredient, topping, sauce, garnish or side of the dish (tomaat, mozzarella, rucola, ossenhaas, friet for hamburger);
- a different dish (pizza for carpaccio, vitello tonnato for carpaccio);
- a more specific dish than this one (cheeseburger for hamburger, broodje carpaccio for carpaccio);
- a kind this dish is not (salade for a burger, broodje for carpaccio).

Answer with JSON only: {"results":[{"i":1,"remove":["..."]}]}. Include every dish number, use an empty list when nothing must go, and copy candidates verbatim.`;

export function synonymUserMessage(dishes: SynonymDish[]): string {
  return JSON.stringify(dishes.map((d, n) => ({ i: n + 1, dish: d.name, candidates: d.candidates })));
}

const norm = (s: string) => s.toLowerCase().trim();

/** The dish's own synonyms minus the removals; anything the model invented is ignored. */
export function keptSynonyms(synonyms: string[], remove: string[]): string[] {
  const gone = new Set(remove.map(norm));
  return synonyms.filter(s => !gone.has(norm(s)));
}

/** Removals per dish number (1-based). Dishes the model left out are absent, so they are not treated as judged. */
export function parseRemovals(content: string, count: number): Map<number, string[]> {
  const out = new Map<number, string[]>();
  let parsed: unknown;
  try { parsed = JSON.parse(content.replace(/^```(?:json)?\s*|\s*```$/g, "")); } catch { return out; }
  const results = (parsed as { results?: unknown })?.results;
  if (!Array.isArray(results)) return out;
  for (const row of results) {
    const i = Number((row as { i?: unknown })?.i);
    const remove = (row as { remove?: unknown })?.remove;
    if (!Number.isInteger(i) || i < 1 || i > count || !Array.isArray(remove)) continue;
    out.set(i, remove.filter((s): s is string => typeof s === "string"));
  }
  return out;
}

/** One model call for a batch. Returns only the dishes that got a verdict; dishes without candidates need no model. */
export async function judgeSynonyms(ai: AiChatTarget, dishes: SynonymDish[]): Promise<SynonymVerdict[]> {
  const asked = dishes.filter(d => d.candidates.length);
  let removals = new Map<number, string[]>();
  if (asked.length) {
    const response = await fetch(ai.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${ai.key}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(40_000),
      body: JSON.stringify({
        model: ai.model,
        temperature: 0,
        // Measured 15-12-2026 on 50 dishes: without this the model spends 7,000 to 11,000 thinking tokens
        // and 45 to 70 s per batch (past our deadline, and billed as output). With "low" it takes 5 s and
        // only differs by keeping more descriptive variants such as "ciabatta carpaccio".
        reasoning_effort: "low",
        response_format: { type: "json_object" },
        messages: [{ role: "system", content: SYNONYM_PROMPT }, { role: "user", content: synonymUserMessage(asked) }],
      }),
    });
    if (!response.ok) throw new Error(`AI ${response.status}: ${(await response.text()).slice(0, 300)}`);
    const data = await response.json();
    removals = parseRemovals(String(data?.choices?.[0]?.message?.content ?? ""), asked.length);
  }
  return dishes.flatMap((d) => {
    const n = asked.indexOf(d);
    const byModel = n < 0 ? [] : removals.get(n + 1);
    if (!byModel) return [];
    // The model may only remove its own candidates; blocked words always go.
    const modelGone = new Set(byModel.map(norm));
    const keep = keptSynonyms(d.synonyms, [...d.blocked, ...d.candidates.filter(c => modelGone.has(norm(c)))]);
    return [{ ...d, keep, remove: d.synonyms.filter(s => !keep.includes(s)) }];
  });
}

/** Prompt rule for every function that lets a model propose synonyms for a dish. */
export const SYNONYM_RULES =
  'Synoniemen: alleen andere namen voor precies hetzelfde gerecht, of de soort gerecht die het is ' +
  '(pizza margherita: "margherita", "pizza"). Nooit losse ingredienten, sauzen, bereidingswijzen, ' +
  'gangen of een ander gerecht (carpaccio is geen "pizza", ossenhaas is geen "carpaccio"). ' +
  'Bij twijfel: geen synoniem.';

