// Owner Pro bought through Google Play Billing (Android app).
// The app only hands over a purchase token. Pro is granted solely on what the Google Play
// Developer API returns for that token (subscriptionsv2), read with the service account in
// GOOGLE_PLAY_SERVICE_ACCOUNT_JSON, so a forged token or notification can grant nothing.
// Rows go into owner_pro_subscriptions with provider 'google', so is_owner_pro() and
// sync_owner_pro_restaurants() treat them like Stripe and Apple rows.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2.118.0";

export const PACKAGE_NAME = "com.dishloopr.app";

/** Play subscription product id -> billing interval. Same ids as the App Store products. */
export const PRO_PRODUCTS: Record<string, "monthly" | "yearly"> = {
  "com.dishloopr.app.pro.monthly": "monthly",
  "com.dishloopr.app.pro.yearly": "yearly",
};

/** The parts of a SubscriptionPurchaseV2 this code reads. */
export interface PlaySubscription {
  subscriptionState?: string;
  acknowledgementState?: string;
  linkedPurchaseToken?: string;
  externalAccountIdentifiers?: { obfuscatedExternalAccountId?: string };
  lineItems?: { productId?: string; expiryTime?: string; autoRenewingPlan?: { autoRenewEnabled?: boolean } }[];
}

// CANCELED = auto-renew turned off: Pro stays on until the paid period ends.
const ENTITLED = new Set([
  "SUBSCRIPTION_STATE_ACTIVE",
  "SUBSCRIPTION_STATE_IN_GRACE_PERIOD",
  "SUBSCRIPTION_STATE_CANCELED",
]);

const API = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PACKAGE_NAME}/purchases`;

const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
const text = (s: string) => new TextEncoder().encode(s);

let cached: { token: string; exp: number } | null = null;

/** OAuth access token for the Play Developer API (service-account JWT, RS256). */
async function accessToken(): Promise<string> {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  const sa = JSON.parse(Deno.env.get("GOOGLE_PLAY_SERVICE_ACCOUNT_JSON") ?? "{}");
  if (!sa.client_email || !sa.private_key) throw new Error("GOOGLE_PLAY_SERVICE_ACCOUNT_JSON ontbreekt");
  const now = Math.floor(Date.now() / 1000);
  const unsigned = [
    { alg: "RS256", typ: "JWT" },
    {
      iss: sa.client_email,
      scope: "https://www.googleapis.com/auth/androidpublisher",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    },
  ].map((part) => b64url(text(JSON.stringify(part)))).join(".");
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----|\s/g, "")), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, text(unsigned)));
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${b64url(sig)}`,
    }),
  });
  const body = await res.json();
  if (!res.ok || !body.access_token) throw new Error(`Google OAuth ${res.status}: ${body.error ?? ""}`);
  cached = { token: body.access_token, exp: Date.now() + (body.expires_in ?? 3600) * 1000 };
  return cached.token;
}

/** Thrown when Google does not know the token: never retry those. */
export class UnknownPurchaseError extends Error {}

export async function getSubscription(purchaseToken: string): Promise<PlaySubscription> {
  const res = await fetch(`${API}/subscriptionsv2/tokens/${encodeURIComponent(purchaseToken)}`, {
    headers: { Authorization: `Bearer ${await accessToken()}` },
  });
  if (res.status === 400 || res.status === 404 || res.status === 410) {
    throw new UnknownPurchaseError(`Google kent dit aankooptoken niet (${res.status})`);
  }
  if (!res.ok) throw new Error(`Google Play API ${res.status}: ${await res.text()}`);
  return await res.json();
}

/** Without acknowledgement Google refunds the purchase after 3 days. */
async function acknowledge(productId: string, purchaseToken: string) {
  const res = await fetch(
    `${API}/subscriptions/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}:acknowledge`,
    { method: "POST", headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" }, body: "{}" },
  );
  if (!res.ok) throw new Error(`Google acknowledge ${res.status}: ${await res.text()}`);
}

/** The row for one Play subscription; null when it holds no Owner Pro product. */
export function proRow(sub: PlaySubscription, purchaseToken: string, userId: string, now = Date.now()) {
  const item = sub.lineItems?.find((li) => li.productId && PRO_PRODUCTS[li.productId]);
  if (!item?.productId || !item.expiryTime) return null;
  const expiry = Date.parse(item.expiryTime);
  const active = ENTITLED.has(sub.subscriptionState ?? "") && expiry > now;
  return {
    user_id: userId,
    provider: "google",
    google_purchase_token: purchaseToken,
    google_product_id: item.productId,
    status: active ? "active" : "inactive",
    billing_interval: PRO_PRODUCTS[item.productId],
    current_period_end: new Date(expiry).toISOString(),
    cancel_at_period_end: sub.subscriptionState === "SUBSCRIPTION_STATE_CANCELED" || item.autoRenewingPlan?.autoRenewEnabled === false,
    updated_at: new Date(now).toISOString(),
  };
}

export type ApplyResult = "active" | "inactive" | "pending" | "other-account" | "no-user" | "not-pro";

/**
 * Read the token at Google, store it and recompute owner_tier.
 * expectedUserId (from the app) must match the account id the purchase was made with.
 */
export async function applyPurchaseToken(
  admin: SupabaseClient,
  purchaseToken: string,
  expectedUserId?: string,
): Promise<ApplyResult> {
  const sub = await getSubscription(purchaseToken);
  if (sub.subscriptionState === "SUBSCRIPTION_STATE_PENDING") return "pending";

  let userId = sub.externalAccountIdentifiers?.obfuscatedExternalAccountId ?? null;
  if (expectedUserId && userId?.toLowerCase() !== expectedUserId.toLowerCase()) return "other-account";
  if (!userId) {
    // Renewals keep the token; plan changes link to the previous one.
    const tokens = [purchaseToken, sub.linkedPurchaseToken].filter(Boolean) as string[];
    const { data } = await admin.from("owner_pro_subscriptions")
      .select("user_id").in("google_purchase_token", tokens).limit(1).maybeSingle();
    userId = data?.user_id ?? null;
  }
  if (!userId) return "no-user";

  const row = proRow(sub, purchaseToken, userId);
  if (!row) return "not-pro";
  const { error } = await admin.from("owner_pro_subscriptions").upsert(row, { onConflict: "google_purchase_token" });
  if (error) throw new Error(error.message);
  if (sub.linkedPurchaseToken) {
    // An upgrade, downgrade or resubscribe replaces the old token: it must stop granting Pro.
    await admin.from("owner_pro_subscriptions").update({ status: "inactive" })
      .eq("google_purchase_token", sub.linkedPurchaseToken);
  }
  if (row.status === "active" && sub.acknowledgementState === "ACKNOWLEDGEMENT_STATE_PENDING") {
    await acknowledge(row.google_product_id, purchaseToken);
  }
  await admin.rpc("sync_owner_pro_restaurants", { _user_id: userId });
  return row.status as "active" | "inactive";
}
