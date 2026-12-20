// Clears the backlog of scraped dish suggestions (status needs_review or suggested) per restaurant.
// Duplicates of an approved dish are rejected without AI (sameDish); the rest goes to the AI in one call
// per restaurant: "gerecht" -> approved, "dubbel" / "geen_gerecht" -> rejected with the reason,
// "twijfel" -> stays open, marked screen_reason 'ai-twijfel' so later runs skip it.
// Restaurants with an owner are skipped: their menu is the owner's call.
// Body: { restaurantIds?: string[] (max 25), limit?: number (restaurants when no ids, max 25), dryRun?: boolean }
import { requireAdminOrInternal, serviceClient } from "../_shared/auth.ts";
import { parseVerdicts, reviewPrompt, splitDuplicates, type OpenItem } from "../_shared/dishReview.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const SYSTEM_USER = "00000000-0000-0000-0000-000000000000";
const OPEN = ["needs_review", "suggested"];
const TWIJFEL = "ai-twijfel";
const MAX_ITEMS = 150; // per AI call; a longer list is finished by the next run

type Link = { id: string; status: string; price: number | null; screen_reason: string | null; dishes: { name: string } | null };
type Db = ReturnType<typeof serviceClient>;

async function askAi(key: string, restaurant: string, approved: string[], open: string[]) {
  const { system, user } = reviewPrompt(restaurant, approved, open);
  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "google/gemini-2.5-flash", response_format: { type: "json_object" },
      messages: [{ role: "system", content: system }, { role: "user", content: user }] }),
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) throw new Error(`AI ${res.status}`);
  const body = await res.json();
  return parseVerdicts(body.choices?.[0]?.message?.content ?? "", open.length);
}

async function reviewRestaurant(db: Db, aiKey: string, id: string, dryRun: boolean) {
  const { data: r } = await db.from("restaurants").select("name, claimed_by_owner_id").eq("id", id).maybeSingle();
  if (!r) return { id, skipped: "niet gevonden" };
  if (r.claimed_by_owner_id) return { id, name: r.name, skipped: "heeft eigenaar" };
  const { data, error } = await db.from("restaurant_dishes")
    .select("id, status, price, screen_reason, dishes(name)").eq("restaurant_id", id).limit(1000);
  if (error) throw error;
  const links = ((data ?? []) as unknown as Link[]).filter((l) => l.dishes?.name);
  const approved = links.filter((l) => l.status === "approved_by_admin" || l.status === "verified_by_owner")
    .map((l) => ({ name: l.dishes!.name, price: l.price }));
  const open: OpenItem[] = links.filter((l) => OPEN.includes(l.status) && l.screen_reason !== TWIJFEL)
    .map((l) => ({ id: l.id, name: l.dishes!.name, price: l.price }));

  const { dup, rest } = splitDuplicates(open, approved);
  const batch = rest.slice(0, MAX_ITEMS);
  const verdicts = batch.length ? await askAi(aiKey, r.name, approved.map((a) => a.name), batch.map((b) => b.name)) : [];
  const decisions = [
    ...dup.map(({ item, of }) => ({ item, oordeel: "dubbel" as const, reden: `Dubbel: ${of} staat al op Dishloopr` })),
    ...batch.map((item, i) => {
      const v = verdicts[i];
      const reden = v.oordeel === "dubbel" && v.van ? `Dubbel: ${v.van}` : v.reden;
      return { item, oordeel: v.oordeel, reden };
    }),
  ];

  const count = { gerecht: 0, dubbel: 0, geen_gerecht: 0, twijfel: 0 };
  const now = new Date().toISOString();
  for (const d of decisions) {
    count[d.oordeel]++;
    if (dryRun) continue;
    const patch = d.oordeel === "gerecht"
      ? { status: "approved_by_admin", approved_at: now, screen_reason: "ai-gerecht" }
      : d.oordeel === "twijfel"
      ? { screen_reason: TWIJFEL }
      : { status: "rejected", rejected_reason: `AI: ${d.reden}`.slice(0, 300) };
    // The status filter keeps a decision an admin made meanwhile.
    const { error: upErr } = await db.from("restaurant_dishes").update(patch).eq("id", d.item.id).in("status", OPEN);
    if (upErr) throw upErr;
  }
  return {
    id, name: r.name, approvedBefore: approved.length, ...count, leftForNextRun: rest.length - batch.length,
    ...(dryRun ? { decisions: decisions.map((d) => `${d.oordeel}: ${d.item.name}${d.oordeel === "gerecht" ? "" : ` (${d.reden})`}`) } : {}),
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const db = serviceClient();
  const deny = await requireAdminOrInternal(req, db, corsHeaders);
  if (deny) return deny;
  try {
    const aiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!aiKey) return json({ error: "LOVABLE_API_KEY ontbreekt" }, 500);
    const body = await req.json().catch(() => ({}));
    const dryRun = body.dryRun === true;
    let ids: string[] = Array.isArray(body.restaurantIds)
      ? body.restaurantIds.filter((x: unknown) => typeof x === "string").slice(0, 25) : [];
    if (!ids.length) {
      const limit = Math.min(Math.max(Number(body.limit) || 10, 1), 25);
      const { data, error } = await db.from("restaurant_dishes")
        .select("restaurant_id, restaurant:restaurants!inner(claimed_by_owner_id)")
        .in("status", OPEN).or(`screen_reason.is.null,screen_reason.neq.${TWIJFEL}`)
        .is("restaurant.claimed_by_owner_id", null).order("restaurant_id").limit(1000);
      if (error) throw error;
      ids = [...new Set((data ?? []).map((d: { restaurant_id: string }) => d.restaurant_id))].slice(0, limit);
    }

    const results = [];
    for (let i = 0; i < ids.length; i += 5) { // 5 restaurants at a time keeps the run under the edge timeout
      results.push(...await Promise.all(ids.slice(i, i + 5).map((id) =>
        reviewRestaurant(db, aiKey, id, dryRun).catch((e) => ({ id, error: e instanceof Error ? e.message : String(e) })))));
    }
    const totals = { gerecht: 0, dubbel: 0, geen_gerecht: 0, twijfel: 0 };
    for (const r of results) for (const k of Object.keys(totals) as (keyof typeof totals)[]) totals[k] += Number((r as Record<string, unknown>)[k] ?? 0);
    if (!dryRun && results.length) {
      await db.from("admin_activity_logs").insert({ user_id: SYSTEM_USER, action_type: "auto_dishes_ai_review",
        entity_type: "restaurant_dishes", entity_id: ids[0], entity_name: null, details: { restaurants: ids.length, ...totals } });
    }
    return json({ dryRun, restaurants: results.length, totals, results });
  } catch (e) {
    console.error("dish-review-ai", e);
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
