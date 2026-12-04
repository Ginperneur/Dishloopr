import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { periodEndIso } from "../_shared/stripePeriod.ts";
import { createClient } from "npm:@supabase/supabase-js@2.118.0";
import { customerIdsForUser } from "../_shared/stripeCustomer.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// The defaults are the live prices. In Stripe test mode set STRIPE_PRO_MONTH_PRICE_ID and
// STRIPE_PRO_YEAR_PRICE_ID to the test prices, which have other IDs.
// Recognise Owner Pro by subscription metadata (inline prices have no fixed id); the price
// ids remain a fallback for subscriptions created before the metadata was set.
const PRICE_MONTHLY = Deno.env.get("STRIPE_PRO_MONTH_PRICE_ID") || "price_1TdPdO3EXkDnjHC3dK2LdvFT";
const PRICE_YEARLY = Deno.env.get("STRIPE_PRO_YEAR_PRICE_ID") || "price_1TdPeD3EXkDnjHC3J5T79Qe7";

const log = (step: string, details?: unknown) =>
  console.log(`[CHECK-OWNER-PRO-STATUS] ${step}${details ? ` - ${JSON.stringify(details)}` : ""}`);

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY not configured");

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? ""
    );
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header");
    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    if (userError || !userData.user?.email) throw new Error("Not authenticated");
    const user = userData.user;

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
    // All of the user's Stripe customers: a one-off payment used to create a fresh customer, and
    // looking only at the newest one switched paying owners' Pro off.
    const customerIds = await customerIdsForUser(stripe, supabaseAdmin, user);

    let isActive = false;
    let interval: string | null = null;
    let periodEnd: string | null = null;
    let cancelAtPeriodEnd = false;
    let stripeCustomerId: string | null = null;
    let stripeSubscriptionId: string | null = null;
    let stripePriceId: string | null = null;

    for (const customerId of customerIds) {
      const subs = await stripe.subscriptions.list({
        customer: customerId,
        status: "all",
        limit: 100,
      });
      const activeSub = subs.data.find((s: Stripe.Subscription) => {
        const priceId = s.items.data[0]?.price?.id;
        return (
          (s.status === "active" || s.status === "trialing") &&
          (s.metadata?.type === "owner_pro" || priceId === PRICE_MONTHLY || priceId === PRICE_YEARLY)
        );
      });
      if (activeSub) {
        isActive = true;
        stripeCustomerId = customerId;
        stripeSubscriptionId = activeSub.id;
        stripePriceId = activeSub.items.data[0].price.id;
        interval = activeSub.items.data[0].price?.recurring?.interval === "year" || stripePriceId === PRICE_YEARLY ? "yearly" : "monthly";
        periodEnd = periodEndIso(activeSub);
        cancelAtPeriodEnd = activeSub.cancel_at_period_end;
        break;
      }
    }

    // Upsert into owner_pro_subscriptions
    if (stripeSubscriptionId) {
      await supabaseAdmin
        .from("owner_pro_subscriptions")
        .upsert(
          {
            user_id: user.id,
            stripe_customer_id: stripeCustomerId,
            stripe_subscription_id: stripeSubscriptionId,
            stripe_price_id: stripePriceId,
            status: isActive ? "active" : "inactive",
            billing_interval: interval,
            current_period_end: periodEnd,
            cancel_at_period_end: cancelAtPeriodEnd,
          },
          { onConflict: "stripe_subscription_id" }
        );
    } else {
      // Mark any previous Stripe record as inactive. Apple (In-App Purchase) rows are kept in
      // sync by apple-pro-verify and apple-pro-notifications, never by Stripe.
      await supabaseAdmin
        .from("owner_pro_subscriptions")
        .update({ status: "inactive" })
        .eq("user_id", user.id)
        .eq("provider", "stripe");
    }

    // Sync restaurants owner_tier
    await supabaseAdmin.rpc("sync_owner_pro_restaurants", { _user_id: user.id });

    log("Status checked", { userId: user.id, isActive, interval });

    return new Response(
      JSON.stringify({
        is_pro: isActive,
        interval,
        current_period_end: periodEnd,
        cancel_at_period_end: cancelAtPeriodEnd,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    log("ERROR", { msg });
    return new Response(JSON.stringify({ error: "De Pro-status kon niet worden opgehaald." }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});