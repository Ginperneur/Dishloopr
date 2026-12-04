// Owner Pro bought through Apple In-App Purchase (iOS app).
// Every signed transaction or notification is checked with Apple's official library
// against Apple Root CA - G3 (embedded below, SHA-256 63:34:3A:BF:...:91:79) before it
// can grant Pro. Rows go into owner_pro_subscriptions with provider 'apple', so
// is_owner_pro() and sync_owner_pro_restaurants() treat them like Stripe rows.
import {
  Environment,
  SignedDataVerifier,
  type JWSRenewalInfoDecodedPayload,
  type JWSTransactionDecodedPayload,
  type ResponseBodyV2DecodedPayload,
} from "npm:@apple/app-store-server-library@3.1.0";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2.118.0";

export const BUNDLE_ID = "com.dishloopr.app";
const APP_APPLE_ID = 6842865078;

/** App Store product id -> billing interval. Must match the products in App Store Connect. */
export const PRO_PRODUCTS: Record<string, "monthly" | "yearly"> = {
  "com.dishloopr.app.pro.monthly": "monthly",
  "com.dishloopr.app.pro.yearly": "yearly",
};

const APPLE_ROOT_CA_G3 = Uint8Array.from(atob("MIICQzCCAcmgAwIBAgIILcX8iNLFS5UwCgYIKoZIzj0EAwMwZzEbMBkGA1UEAwwSQXBwbGUgUm9vdCBDQSAtIEczMSYwJAYDVQQLDB1BcHBsZSBDZXJ0aWZpY2F0aW9uIEF1dGhvcml0eTETMBEGA1UECgwKQXBwbGUgSW5jLjELMAkGA1UEBhMCVVMwHhcNMTQwNDMwMTgxOTA2WhcNMzkwNDMwMTgxOTA2WjBnMRswGQYDVQQDDBJBcHBsZSBSb290IENBIC0gRzMxJjAkBgNVBAsMHUFwcGxlIENlcnRpZmljYXRpb24gQXV0aG9yaXR5MRMwEQYDVQQKDApBcHBsZSBJbmMuMQswCQYDVQQGEwJVUzB2MBAGByqGSM49AgEGBSuBBAAiA2IABJjpLz1AcqTtkyJygRMc3RCV8cWjTnHcFBbZDuWmBSp3ZHtfTjjTuxxEtX/1H7YyYl3J6YRbTzBPEVoA/VhYDKX1DyxNB0cTddqXl5dvMVztK517IDvYuVTZXpmkOlEKMaNCMEAwHQYDVR0OBBYEFLuw3qFYM4iapIqZ3r6966/ayySrMA8GA1UdEwEB/wQFMAMBAf8wDgYDVR0PAQH/BAQDAgEGMAoGCCqGSM49BAMDA2gAMGUCMQCD6cHEFl4aXTQY2e3v9GwOAEZLuN+yRhHFD/3meoyhpmvOwgPUnPWTxnS4at+qIxUCMG1mihDK1A3UT82NQz60imOlM27jbdoXt2QfyFMm+YhidDkLF1vLUagM6BgD56KyKA=="), (c) => c.charCodeAt(0));

// TestFlight and App Review buy in the sandbox, the App Store in production: accept both,
// and record which one it was.
const verifiers = [
  new SignedDataVerifier([APPLE_ROOT_CA_G3 as never], true, Environment.PRODUCTION, BUNDLE_ID, APP_APPLE_ID),
  new SignedDataVerifier([APPLE_ROOT_CA_G3 as never], true, Environment.SANDBOX, BUNDLE_ID),
];

async function firstValid<T>(check: (v: SignedDataVerifier) => Promise<T>): Promise<T> {
  let last: unknown;
  for (const v of verifiers) {
    try {
      return await check(v);
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

export const verifyTransaction = (jws: string) =>
  firstValid<JWSTransactionDecodedPayload>((v) => v.verifyAndDecodeTransaction(jws));
export const verifyRenewalInfo = (jws: string) =>
  firstValid<JWSRenewalInfoDecodedPayload>((v) => v.verifyAndDecodeRenewalInfo(jws));
export const verifyNotification = (jws: string) =>
  firstValid<ResponseBodyV2DecodedPayload>((v) => v.verifyAndDecodeNotification(jws));

/** The row for one verified Pro transaction; null when it is not an Owner Pro product. */
export function proRow(tx: JWSTransactionDecodedPayload, userId: string, now = Date.now()) {
  const interval = tx.productId ? PRO_PRODUCTS[tx.productId] : undefined;
  if (!interval || !tx.originalTransactionId || !tx.expiresDate) return null;
  const active = !tx.revocationDate && tx.expiresDate > now;
  return {
    user_id: userId,
    provider: "apple",
    apple_original_transaction_id: tx.originalTransactionId,
    apple_product_id: tx.productId,
    apple_environment: String(tx.environment ?? ""),
    status: active ? "active" : "inactive",
    billing_interval: interval,
    current_period_end: new Date(tx.expiresDate).toISOString(),
    updated_at: new Date(now).toISOString(),
  };
}

/** Store the transaction and recompute owner_tier for the user's restaurants. */
export async function applyProTransaction(
  admin: SupabaseClient,
  tx: JWSTransactionDecodedPayload,
  userId: string,
  extra: Record<string, unknown> = {},
) {
  const row = proRow(tx, userId);
  if (!row) return null;
  const { error } = await admin
    .from("owner_pro_subscriptions")
    .upsert({ ...row, ...extra }, { onConflict: "apple_original_transaction_id" });
  if (error) throw new Error(error.message);
  await admin.rpc("sync_owner_pro_restaurants", { _user_id: userId });
  return row;
}
