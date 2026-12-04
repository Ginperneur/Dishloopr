// App Store Server Notifications V2 for Owner Pro (set this function's URL in App Store
// Connect, for production and sandbox). Renewals, expiry, refunds and turning off
// auto-renew update the user's Apple row. Anything that fails Apple's signature check is
// ignored; Apple retries on non-2xx, so only server errors return 500.
import { serviceClient } from "../_shared/auth.ts";
import { applyProTransaction, verifyNotification, verifyRenewalInfo, verifyTransaction } from "../_shared/applePro.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  const { signedPayload } = await req.json().catch(() => ({ signedPayload: null }));
  if (typeof signedPayload !== "string") return new Response("missing payload", { status: 400 });

  let notification;
  try {
    notification = await verifyNotification(signedPayload);
  } catch (e) {
    console.error("[APPLE-PRO-NOTIFY] invalid signature", e instanceof Error ? e.message : e);
    return new Response("invalid", { status: 400 });
  }

  const data = notification.data;
  if (!data?.signedTransactionInfo) return new Response("ok"); // e.g. TEST notifications

  try {
    const tx = await verifyTransaction(data.signedTransactionInfo);
    const admin = serviceClient();

    // The purchase carries the user id as appAccountToken; fall back to the stored row.
    let userId = tx.appAccountToken ?? null;
    if (!userId && tx.originalTransactionId) {
      const { data: row } = await admin.from("owner_pro_subscriptions")
        .select("user_id").eq("apple_original_transaction_id", tx.originalTransactionId).maybeSingle();
      userId = row?.user_id ?? null;
    }
    if (!userId) {
      console.error("[APPLE-PRO-NOTIFY] no user for", tx.originalTransactionId, notification.notificationType);
      return new Response("ok");
    }

    let cancelAtPeriodEnd = false;
    if (data.signedRenewalInfo) {
      const renewal = await verifyRenewalInfo(data.signedRenewalInfo);
      cancelAtPeriodEnd = renewal.autoRenewStatus === 0;
    }
    await applyProTransaction(admin, tx, userId, { cancel_at_period_end: cancelAtPeriodEnd });
    console.log("[APPLE-PRO-NOTIFY]", notification.notificationType, notification.subtype ?? "", tx.originalTransactionId);
    return new Response("ok");
  } catch (e) {
    console.error("[APPLE-PRO-NOTIFY] failed", e instanceof Error ? e.message : e);
    return new Response("error", { status: 500 });
  }
});
