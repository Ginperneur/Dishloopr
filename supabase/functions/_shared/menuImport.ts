// Shared by parse-menu-pdf and parse-menu-image: the AI instruction, reading its answer and saving
// the dishes. A dish the restaurant already has (sameDish, any status) is never added again;
// it only gets a missing price, section or description filled in. Rejected links stay rejected.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2.118.0";
import { parsePrice } from "./overtureBulk.ts";

export const MENU_PROMPT = `Je bent een expert in het lezen van menukaarten. Lees de hele kaart (alle pagina's) en geef elk gerecht één keer.

REGELS:
- name: de naam zoals een gast het bestelt. Staan varianten als opsomming onder een kopje (bijv. "Uitsmijter" met "naturel" en "ham en kaas"), zet dan kopje en variant samen in de naam: "Uitsmijter ham en kaas". Laat portie-info tussen haakjes weg.
- price: de prijs als getal (4.75). Meerdere maten of prijzen: de laagste. Geen prijs: null.
- section: het kopje waar het gerecht onder staat, of null.
- description: de omschrijving zoals op de kaart, of null.
- confidence: hoe zeker je bent dat dit een echt gerecht op deze kaart is (0.0 tot 1.0).
- Geen drankjes, behalve speciale cocktails.
- Geen toeslagen of supplementen (zoals "+1,50 vega variant"), extra bakjes, losse sauzen of prijsregels als eigen gerecht.
- Staat hetzelfde gerecht op meerdere kaarten (lunch en diner), geef het één keer.

Retourneer alleen een JSON array: [{"name": "Gerecht", "price": 12.5, "section": "Hoofdgerechten", "description": null, "confidence": 0.95}]`;

export type MenuDish = { name: string; price: number | null; section: string | null; description: string | null; confidence: number };

const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

/** Reads the JSON array from the AI answer; drops entries without a usable name. */
export function parseMenuDishes(aiContent: string): MenuDish[] {
  const match = aiContent.match(/\[[\s\S]*\]/);
  if (!match) throw new Error("AI antwoord bevat geen JSON array");
  const raw: unknown = JSON.parse(match[0]);
  if (!Array.isArray(raw)) throw new Error("AI antwoord bevat geen JSON array");
  return raw.flatMap((d) => {
    const name = formatDishName(text(d?.name, 120) ?? "");
    if (name.length < 2) return [];
    const confidence = typeof d.confidence === "number" && d.confidence >= 0 && d.confidence <= 1 ? d.confidence : 0.7;
    return [{ name, price: parsePrice(d.price == null ? null : String(d.price)), section: text(d.section, 80), description: text(d.description, 300), confidence }];
  });
}

export function formatDishName(name: string): string {
  const t = name.trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1).toLowerCase() : "";
}

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Same dish, other spelling: case, accents, "(3 eieren)" and "+ toebehoren" do not count. */
export const dishKey = (name: string) =>
  plain(name).replace(/\([^)]*\)/g, " ").replace(/\+.*$/, " ").replace(/[^a-z0-9]+/g, " ").trim();

/** Same key, or same price and one name holds the other as whole words ("Cheeseburger" and
 *  "Broodje cheeseburger" at 20.25). Equal prices keep "Tosti ham" apart from "Tosti ham en kaas". */
export function sameDish(aName: string, aPrice: number | null, bName: string, bPrice: number | null): boolean {
  const a = dishKey(aName), b = dishKey(bName);
  if (!a || !b) return false;
  if (a === b) return true;
  if (aPrice == null || bPrice == null || aPrice !== bPrice) return false;
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return ` ${long} `.includes(` ${short} `);
}

/** Accents become plain letters ("Apfelstrüdel" -> "apfelstrudel") instead of being dropped. */
export const dishSlug = (name: string) => plain(name).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

type Link = { id: string; dish_id: string; status: string; price: number | null; menu_section: string | null; description: string | null; dishes: { name: string } | null };

export async function saveMenuDishes(db: SupabaseClient, restaurantId: string, dishes: MenuDish[], source: "menu_pdf" | "menu_image") {
  const results = { added: [] as string[], existing: [] as string[], errors: [] as string[] };
  const { data: links, error } = await db.from("restaurant_dishes")
    .select("id, dish_id, status, price, menu_section, description, dishes(name)").eq("restaurant_id", restaurantId);
  if (error) throw error;
  const known: { name: string; price: number | null; link: Link | null }[] = []; // link null: added in this upload
  const linkedDishIds = new Set<string>();
  for (const l of (links ?? []) as unknown as Link[]) {
    linkedDishIds.add(l.dish_id);
    if (l.dishes?.name) known.push({ name: l.dishes.name, price: l.price, link: l });
  }

  for (const dish of dishes) {
    try {
      const key = dishKey(dish.name);
      const slug = dishSlug(dish.name);
      if (!key || !slug) continue;
      const match = known.find((k) => sameDish(k.name, k.price, dish.name, dish.price));
      if (match) {
        const link = match.link;
        results.existing.push(dish.name);
        if (!link || link.status === "rejected") continue;
        const fill: Record<string, unknown> = {};
        if (link.price == null && dish.price != null) fill.price = dish.price;
        if (!link.menu_section && dish.section) fill.menu_section = dish.section;
        if (!link.description && dish.description) fill.description = dish.description;
        if (Object.keys(fill).length) await db.from("restaurant_dishes").update(fill).eq("id", link.id);
        continue;
      }

      const { data: found } = await db.from("dishes").select("id")
        .or(`slug.eq.${slug},name.ilike."${dish.name.replace(/["\\%_]/g, "")}"`).limit(1);
      let dishId: string = found?.[0]?.id ?? "";
      if (!dishId) {
        const { data: created, error: insertError } = await db.from("dishes")
          .insert({ name: dish.name, slug, is_active: true }).select("id").single();
        if (insertError || !created) { results.errors.push(dish.name); continue; }
        dishId = created.id;
      }
      known.push({ name: dish.name, price: dish.price, link: null });
      if (linkedDishIds.has(dishId)) { results.existing.push(dish.name); continue; }
      linkedDishIds.add(dishId);
      // ignoreDuplicates: never touch the status of a link that appeared since the read above.
      const { error: linkError } = await db.from("restaurant_dishes").upsert({
        restaurant_id: restaurantId, dish_id: dishId, status: "suggested", source, confidence_score: dish.confidence,
        price: dish.price, menu_section: dish.section, description: dish.description,
      }, { onConflict: "restaurant_id,dish_id", ignoreDuplicates: true });
      if (linkError) { results.errors.push(dish.name); continue; }
      results.added.push(dish.name);
    } catch (e) {
      console.error("Error processing dish:", e);
      results.errors.push(dish.name);
    }
  }
  return results;
}
