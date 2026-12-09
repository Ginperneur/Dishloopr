// The Android app sends Google Play purchase tokens (after a purchase, a restore or on launch).
// Pro is granted only on what the Play Developer API says about each token, and only when the
// purchase was made for this signed-in user (obfuscatedAccountId = user id).
import { getCaller, serviceClient } from "../_shared/auth.ts";
import { applyPurchaseToken, UnknownPurchaseError } from "../_shared/googlePro.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const user = await getCaller(req);
  if (!user) return json({ error: "Log in om Pro te activeren" }, 401);

  const { tokens } = await req.json().catch(() => ({ tokens: null }));
  if (!Array.isArray(tokens) || tokens.length === 0 || tokens.length > 20) {
    return json({ error: "Geen aankopen ontvangen" }, 400);
  }

  const admin = serviceClient();
  let active = false;
  let pending = false;
  const skipped: string[] = [];
  for (const token of tokens) {
    if (typeof token !== "string" || token.length > 1000) continue;
    try {
      const result = await applyPurchaseToken(admin, token, user.id);
      if (result === "active") active = true;
      else if (result === "pending") pending = true;
      else if (result === "other-account") skipped.push("ander account");
      else if (result === "not-pro") skipped.push("geen Pro-product");
    } catch (e) {
      console.error("[GOOGLE-PRO-VERIFY] rejected", e instanceof Error ? e.message : e);
      if (!(e instanceof UnknownPurchaseError)) return json({ error: "Google Play is nu niet bereikbaar" }, 502);
      skipped.push("onbekende aankoop");
    }
  }
  return json({ active, pending, skipped });
});
