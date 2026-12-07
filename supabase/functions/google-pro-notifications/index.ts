// Google Play Real-time Developer Notifications for Owner Pro, delivered by a Pub/Sub push
// subscription to this function's URL. Renewals, cancellations, holds, refunds and plan
// changes re-read the token at Google; the message itself is never trusted, so a forged push
// can change nothing. Pub/Sub retries on non-2xx, so only temporary failures return 500.
import { serviceClient } from "../_shared/auth.ts";
import { applyPurchaseToken, PACKAGE_NAME, UnknownPurchaseError } from "../_shared/googlePro.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  let note;
  try {
    const { message } = await req.json();
    note = JSON.parse(atob(message.data));
  } catch {
    return new Response("bad message", { status: 400 });
  }
  if (note.packageName !== PACKAGE_NAME) return new Response("ok");

  const token = note.subscriptionNotification?.purchaseToken ?? note.voidedPurchaseNotification?.purchaseToken;
  if (typeof token !== "string") return new Response("ok"); // testNotification, one-time products

  try {
    const result = await applyPurchaseToken(serviceClient(), token);
    console.log("[GOOGLE-PRO-NOTIFY]", note.subscriptionNotification?.notificationType ?? "voided", result);
    return new Response("ok");
  } catch (e) {
    console.error("[GOOGLE-PRO-NOTIFY] failed", e instanceof Error ? e.message : e);
    return new Response("error", { status: e instanceof UnknownPurchaseError ? 200 : 500 });
  }
});
