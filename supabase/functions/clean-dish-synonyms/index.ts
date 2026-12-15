// Admin-only: removes ingredients, side dishes and other dishes from dishes.synonyms.
// Default is a dry run (one batch, nothing written). With { dryRun: false } it works through the
// suspect dishes for about 100 seconds per call; call it again until `processed` is 0.
// Every judged dish gets a row in dish_synonyms_backup first, so the old lists can be put back.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.118.0";
import { aiChatTarget } from "../_shared/aiChat.ts";
import { enforceRateLimit } from "../_shared/rateLimit.ts";
import { judgeSynonyms, SYNONYM_MODEL, type SynonymDish, type SynonymVerdict } from "../_shared/synonymCleanup.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const BATCH = 50;
const PARALLEL = 4;
const TIME_BUDGET_MS = 100_000;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const rl = await enforceRateLimit(req, {
    functionName: "clean-dish-synonyms",
    isAi: true,
    user: { max: 60, window: 1800 },
    anon: { max: 0, window: 3600 },
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabase = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
    const authClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!);
    const { data: { user } } = await authClient.auth.getUser(authHeader.replace("Bearer ", ""));
    if (!user) return json({ error: "Unauthorized" }, 401);
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: user.id, _role: "admin" });
    if (!isAdmin) return json({ error: "Forbidden" }, 403);

    const ai = aiChatTarget(SYNONYM_MODEL);
    if (!ai) throw new Error("GEMINI_API_KEY or LOVABLE_API_KEY not configured");

    const body = await req.json().catch(() => ({}));
    const dryRun = body?.dryRun !== false;
    const started = Date.now();
    let after = typeof body?.after === "string" ? body.after : "00000000-0000-0000-0000-000000000000";
    const verdicts: SynonymVerdict[] = [];
    let processed = 0, changed = 0, removed = 0, failedBatches = 0;

    do {
      const { data, error } = await supabase.rpc("suspect_synonym_dishes", {
        p_after: after, p_limit: dryRun ? BATCH : BATCH * PARALLEL,
      });
      if (error) throw new Error(error.message);
      const dishes = (data ?? []) as SynonymDish[];
      if (!dishes.length) break;
      after = dishes[dishes.length - 1].id;

      const batches: SynonymDish[][] = [];
      for (let i = 0; i < dishes.length; i += BATCH) batches.push(dishes.slice(i, i + BATCH));
      const judged = (await Promise.all(batches.map(b =>
        judgeSynonyms(ai, b).catch((e) => { failedBatches++; console.error("batch failed:", e); return [] as SynonymVerdict[]; }),
      ))).flat();

      processed += judged.length;
      removed += judged.reduce((n, v) => n + v.remove.length, 0);
      if (dryRun) { verdicts.push(...judged); break; }

      // Backup and update in one transaction; the SQL side refuses anything that is not a pure removal.
      const { data: updated, error: applyError } = await supabase.rpc("apply_dish_synonym_cleanup", {
        p_rows: judged.map(v => ({ id: v.id, synonyms: v.keep })),
      });
      if (applyError) throw new Error(applyError.message);
      changed += Number(updated) || 0;
    } while (Date.now() - started < TIME_BUDGET_MS);

    return json({
      dryRun, model: ai.model, processed, changed, removed, failedBatches, after,
      ...(dryRun ? { report: verdicts.map(v => ({ id: v.id, name: v.name, keep: v.keep, remove: v.remove })) } : {}),
    });
  } catch (e) {
    console.error("clean-dish-synonyms error:", e);
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});
