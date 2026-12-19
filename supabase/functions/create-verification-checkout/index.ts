import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { safeOrigin } from "../_shared/auth.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.118.0";
import { withVat } from "../_shared/vat.ts";
import { billingParams } from "../_shared/billing.ts";
import { getOrCreateCustomer } from "../_shared/stripeCustomer.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : "";
  console.log(`[VERIFICATION-CHECKOUT] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? ""
  );

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "");
    const { data } = await supabaseClient.auth.getUser(token);
    const user = data.user;
    if (!user?.email) throw new Error("User not authenticated");

    const { claimId, restaurantId } = await req.json();
    if (!claimId || !restaurantId) throw new Error("Missing claimId or restaurantId");

    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } },
    );
    const { data: ownClaim } = await adminClient
      .from("restaurant_claims")
      .select("id, user_id, restaurant_id, status")
      .eq("id", claimId)
      .maybeSingle();
    if (!ownClaim || ownClaim.user_id !== user.id || ownClaim.restaurant_id !== restaurantId ||
        ["verified", "rejected", "superseded"].includes(ownClaim.status)) {
      return new Response(JSON.stringify({ error: "Claim not found" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 403,
      });
    }

    const { data: restaurant } = await adminClient.from("restaurants").select("slug").eq("id", restaurantId).maybeSingle();
    if (!restaurant?.slug) throw new Error("Restaurant not found");

    logStep("Creating verification checkout", { claimId, restaurantId, userId: user.id });

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    const customerId = await getOrCreateCustomer(stripe, adminClient, user);

    const origin = safeOrigin(req);

    const session = await stripe.checkout.sessions.create(await withVat(stripe, {
      customer: customerId,
      // Bank payments only: iDEAL and Bancontact report the account holder's name as the bank
      // knows it (verified_name), which the admin compares with the business. A card name is typed.
      payment_method_types: ["ideal", "bancontact"],
      line_items: [{
        quantity: 1,
        price_data: { currency: "eur", unit_amount: 100, tax_behavior: "exclusive" as const, product_data: { name: "Verificatie restaurantclaim" } },
      }],
      mode: "payment",
      // A receipt with the business details, like every other Dishloopr payment.
      ...billingParams({ mode: "payment", customerId, description: "Verificatie restaurantclaim" }),
      success_url: `${origin}/claim/${encodeURIComponent(restaurant.slug)}?betaald=1`,
      cancel_url: `${origin}/claim/${encodeURIComponent(restaurant.slug)}`,
      metadata: {
        type: "micro_payment_verification",
        claim_id: claimId,
        restaurant_id: restaurantId,
        user_id: user.id,
      },
      payment_intent_data: {
        metadata: {
          type: "micro_payment_verification",
          claim_id: claimId,
          restaurant_id: restaurantId,
          user_id: user.id,
        },
      },
    }));

    logStep("Checkout session created", { sessionId: session.id });

    return new Response(JSON.stringify({ url: session.url }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: errorMessage });
    return new Response(JSON.stringify({ error: "De betaling kon niet starten. Probeer het later opnieuw." }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
