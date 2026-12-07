// Checks Owner Pro via Google Play: which subscription states grant Pro (_shared/googlePro.ts).
// Usage from the repo root: deno run -A --config supabase/tests/deno.json supabase/tests/google-pro.ts
const repo = Deno.args[0] ?? Deno.cwd();
const { proRow } = await import(`file://${repo}/supabase/functions/_shared/googlePro.ts`);
const now = Date.parse("2026-12-07T12:00:00Z");
const later = new Date(now + 86400000).toISOString();
const sub = (over: Record<string, unknown>, item: Record<string, unknown> = {}) => ({
  subscriptionState: "SUBSCRIPTION_STATE_ACTIVE",
  lineItems: [{ productId: "com.dishloopr.app.pro.monthly", expiryTime: later, autoRenewingPlan: { autoRenewEnabled: true }, ...item }],
  ...over,
});
const row = (s: Record<string, unknown>) => proRow(s, "tok", "u1", now);
let ok = true;
const check = (label: string, pass: boolean) => { ok &&= pass; console.log(pass ? "PASS" : "FAIL", label); };
check("active monthly", row(sub({}))?.status === "active");
check("yearly interval", row(sub({}, { productId: "com.dishloopr.app.pro.yearly" }))?.billing_interval === "yearly");
check("grace period keeps Pro", row(sub({ subscriptionState: "SUBSCRIPTION_STATE_IN_GRACE_PERIOD" }))?.status === "active");
check("cancelled keeps Pro until expiry", row(sub({ subscriptionState: "SUBSCRIPTION_STATE_CANCELED" }))?.status === "active");
check("cancelled marks period end", row(sub({ subscriptionState: "SUBSCRIPTION_STATE_CANCELED" }))?.cancel_at_period_end === true);
check("on hold is inactive", row(sub({ subscriptionState: "SUBSCRIPTION_STATE_ON_HOLD" }))?.status === "inactive");
check("expired is inactive", row(sub({ subscriptionState: "SUBSCRIPTION_STATE_EXPIRED" }))?.status === "inactive");
check("past expiry is inactive", row(sub({}, { expiryTime: new Date(now - 1).toISOString() }))?.status === "inactive");
check("other product ignored", row(sub({}, { productId: "com.other.thing" })) === null);
check("provider google", row(sub({}))?.provider === "google");
Deno.exit(ok ? 0 : 1);
