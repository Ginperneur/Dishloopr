// Deletes the signed-in user's account for good (App Store 5.1.1(v), Google Play account deletion).
// Order matters: running Stripe subscriptions are cancelled first, so nobody keeps paying for a
// deleted account; if that fails nothing is deleted. Then prepare_account_deletion() stops Pro and
// releases restaurants, and deleting the auth user cascades to the profile and everything linked.
// App Store and Google Play subscriptions cannot be cancelled by us; the answer says which one runs.
import Stripe from "https://esm.sh/stripe@18.5.0";
import { getCaller, serviceClient } from "../_shared/auth.ts";
import { customerIdsForUser } from "../_shared/stripeCustomer.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const LIVE = new Set(["active", "trialing", "past_due", "unpaid", "incomplete"]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const user = await getCaller(req);
  if (!user) return json({ error: "Log in om je account te verwijderen" }, 401);
  const { confirm } = await req.json().catch(() => ({ confirm: null }));
  if (confirm !== "VERWIJDEREN") return json({ error: 'Typ "VERWIJDEREN" om te bevestigen' }, 400);

  const admin = serviceClient();

  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  if (stripeKey) {
    try {
      const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
      for (const customer of await customerIdsForUser(stripe, admin, user)) {
        const subs = await stripe.subscriptions.list({ customer, status: "all", limit: 100 });
        for (const s of subs.data) if (LIVE.has(s.status)) await stripe.subscriptions.cancel(s.id);
      }
    } catch (e) {
      console.error("[DELETE-ACCOUNT] stripe", e instanceof Error ? e.message : e);
      return json({ error: "Je abonnementen konden niet worden opgezegd. Er is niets verwijderd; probeer het later opnieuw." }, 502);
    }
  }

  const { data: storeSubs } = await admin.from("owner_pro_subscriptions")
    .select("provider").eq("user_id", user.id).eq("status", "active").in("provider", ["apple", "google"]);
  const store = storeSubs?.[0]?.provider ?? null;

  const { error: prepError } = await admin.rpc("prepare_account_deletion", { _user_id: user.id });
  if (prepError) {
    console.error("[DELETE-ACCOUNT] prepare", prepError.message);
    return json({ error: "Verwijderen lukte niet. Mail ons via info@dishloopr.com, dan doen we het voor je." }, 500);
  }
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("[DELETE-ACCOUNT] auth", error.message);
    return json({ error: "Verwijderen lukte niet. Mail ons via info@dishloopr.com, dan doen we het voor je." }, 500);
  }
  console.log("[DELETE-ACCOUNT] deleted", user.id);
  return json({ deleted: true, store });
});
