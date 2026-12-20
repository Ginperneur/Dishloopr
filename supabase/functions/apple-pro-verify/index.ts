// The iOS app sends Apple's signed transactions (after a purchase, a restore or on launch).
// Pro is granted only when Apple's signature checks out, the product is Owner Pro and the
// purchase was made for this signed-in user (appAccountToken = user id).
import { getCaller, serviceClient } from "../_shared/auth.ts";
import { applyProTransaction, verifyTransaction } from "../_shared/applePro.ts";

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

  const { transactions } = await req.json().catch(() => ({ transactions: null }));
  if (!Array.isArray(transactions) || transactions.length === 0 || transactions.length > 20) {
    return json({ error: "Geen transacties ontvangen" }, 400);
  }

  const admin = serviceClient();
  let active = false;
  const skipped: string[] = [];
  for (const jws of transactions) {
    if (typeof jws !== "string") continue;
    try {
      const tx = await verifyTransaction(jws);
      if (tx.appAccountToken?.toLowerCase() !== user.id.toLowerCase()) {
        skipped.push("ander account");
        continue;
      }
      const row = await applyProTransaction(admin, tx, user.id);
      if (!row) skipped.push("geen Pro-product");
      else if (row.status === "active") active = true;
    } catch (e) {
      const err = e as { status?: unknown; cause?: unknown; message?: unknown; stack?: unknown };
      const cause = err?.cause as { message?: unknown; stack?: unknown } | undefined;
      console.error("[APPLE-PRO-VERIFY] rejected", JSON.stringify({
        status: err?.status ?? null,
        message: String(err?.message ?? ""),
        cause: cause ? String(cause.message ?? cause) : null,
        causeStack: cause?.stack ? String(cause.stack).slice(0, 800) : null,
      }));
      skipped.push("ongeldige handtekening");
    }
  }
  return json({ active, skipped });
});
