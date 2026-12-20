// Owner Pro bought through Apple In-App Purchase (iOS app).
// Every signed transaction or notification is checked against Apple Root CA - G3
// (embedded below, SHA-256 63:34:3A:BF:...:91:79) before it can grant Pro. Rows go into
// owner_pro_subscriptions with provider 'apple', so is_owner_pro() and
// sync_owner_pro_restaurants() treat them like Stripe rows.
//
// The checks are those of Apple's app-store-server-library (chain to the pinned root, Apple's
// marker extensions, validity dates, ES256 signature, bundle id, environment), done with
// WebCrypto: that library needs node:crypto X509Certificate methods (toString, verify, raw)
// which the Supabase edge runtime does not implement, so every purchase was rejected.
// ponytail: no OCSP revocation check (the library's online check); add it if Apple ever
// revokes a signing certificate.
import * as x509 from "npm:@peculiar/x509@1.12.3";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2.118.0";

export const BUNDLE_ID = "com.dishloopr.app";
const APP_APPLE_ID = 6842865078;

/** App Store product id -> billing interval. Must match the products in App Store Connect. */
export const PRO_PRODUCTS: Record<string, "monthly" | "yearly"> = {
  "com.dishloopr.app.pro.monthly": "monthly",
  "com.dishloopr.app.pro.yearly": "yearly",
};

const APPLE_ROOT_CA_G3 = Uint8Array.from(atob("MIICQzCCAcmgAwIBAgIILcX8iNLFS5UwCgYIKoZIzj0EAwMwZzEbMBkGA1UEAwwSQXBwbGUgUm9vdCBDQSAtIEczMSYwJAYDVQQLDB1BcHBsZSBDZXJ0aWZpY2F0aW9uIEF1dGhvcml0eTETMBEGA1UECgwKQXBwbGUgSW5jLjELMAkGA1UEBhMCVVMwHhcNMTQwNDMwMTgxOTA2WhcNMzkwNDMwMTgxOTA2WjBnMRswGQYDVQQDDBJBcHBsZSBSb290IENBIC0gRzMxJjAkBgNVBAsMHUFwcGxlIENlcnRpZmljYXRpb24gQXV0aG9yaXR5MRMwEQYDVQQKDApBcHBsZSBJbmMuMQswCQYDVQQGEwJVUzB2MBAGByqGSM49AgEGBSuBBAAiA2IABJjpLz1AcqTtkyJygRMc3RCV8cWjTnHcFBbZDuWmBSp3ZHtfTjjTuxxEtX/1H7YyYl3J6YRbTzBPEVoA/VhYDKX1DyxNB0cTddqXl5dvMVztK517IDvYuVTZXpmkOlEKMaNCMEAwHQYDVR0OBBYEFLuw3qFYM4iapIqZ3r6966/ayySrMA8GA1UdEwEB/wQFMAMBAf8wDgYDVR0PAQH/BAQDAgEGMAoGCCqGSM49BAMDA2gAMGUCMQCD6cHEFl4aXTQY2e3v9GwOAEZLuN+yRhHFD/3meoyhpmvOwgPUnPWTxnS4at+qIxUCMG1mihDK1A3UT82NQz60imOlM27jbdoXt2QfyFMm+YhidDkLF1vLUagM6BgD56KyKA=="), (c) => c.charCodeAt(0));

/** The fields of Apple's signed payloads this code uses. */
export interface AppleTransaction {
  bundleId?: string;
  environment?: string;
  productId?: string;
  originalTransactionId?: string;
  expiresDate?: number;
  revocationDate?: number;
  appAccountToken?: string;
}
export interface AppleRenewalInfo { environment?: string; autoRenewStatus?: number }
export interface AppleNotification {
  notificationType?: string;
  subtype?: string;
  data?: {
    bundleId?: string;
    appAppleId?: number;
    environment?: string;
    signedTransactionInfo?: string;
    signedRenewalInfo?: string;
  };
  summary?: { bundleId?: string; appAppleId?: number; environment?: string };
}

x509.cryptoProvider.set(crypto);
const appleRoot = new x509.X509Certificate(APPLE_ROOT_CA_G3);
const LEAF_MARKER = "1.2.840.113635.100.6.11.1"; // App Store receipt signing
const INTERMEDIATE_MARKER = "1.2.840.113635.100.6.2.1"; // Apple WWDR intermediate
// TestFlight and App Review buy in the sandbox, the App Store in production: accept both,
// and record which one it was.
const ENVIRONMENTS = ["Production", "Sandbox"];

const fromB64url = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
const decodeJson = (s: string) => JSON.parse(new TextDecoder().decode(fromB64url(s)));

/** Verifies an App Store JWS (x5c chain to Apple Root CA - G3, ES256) and returns its payload. */
async function verifyAppleJws(jws: string): Promise<Record<string, unknown>> {
  const [h, p, sig, extra] = jws.split(".");
  if (!h || !p || !sig || extra !== undefined) throw new Error("geen JWS");
  const header = decodeJson(h);
  if (header.alg !== "ES256" || !Array.isArray(header.x5c) || header.x5c.length !== 3) throw new Error("ongeldige JWS-header");
  const [leaf, intermediate] = header.x5c.slice(0, 2).map((c: string) => new x509.X509Certificate(c));
  const now = new Date();
  const chainOk =
    intermediate.issuer === appleRoot.subject &&
    leaf.issuer === intermediate.subject &&
    await intermediate.verify({ publicKey: appleRoot, date: now }) &&
    await leaf.verify({ publicKey: intermediate, date: now }) &&
    await appleRoot.verify({ publicKey: appleRoot, date: now }) &&
    intermediate.getExtension(x509.BasicConstraintsExtension)?.ca === true &&
    !!leaf.getExtension(LEAF_MARKER) &&
    !!intermediate.getExtension(INTERMEDIATE_MARKER);
  if (!chainOk) throw new Error("certificaatketen niet van Apple");
  const key = await leaf.publicKey.export({ name: "ECDSA", namedCurve: "P-256" }, ["verify"]);
  const signed = await crypto.subtle.verify(
    { name: "ECDSA", hash: "SHA-256" }, key, fromB64url(sig), new TextEncoder().encode(`${h}.${p}`),
  );
  if (!signed) throw new Error("ongeldige handtekening");
  return decodeJson(p);
}

const checkEnvironment = (env: unknown) => {
  if (!ENVIRONMENTS.includes(String(env))) throw new Error(`onbekende omgeving ${env}`);
};

export async function verifyTransaction(jws: string): Promise<AppleTransaction> {
  const tx = await verifyAppleJws(jws) as AppleTransaction;
  if (tx.bundleId !== BUNDLE_ID) throw new Error("andere app");
  checkEnvironment(tx.environment);
  return tx;
}

export async function verifyRenewalInfo(jws: string): Promise<AppleRenewalInfo> {
  const info = await verifyAppleJws(jws) as AppleRenewalInfo;
  checkEnvironment(info.environment);
  return info;
}

export async function verifyNotification(jws: string): Promise<AppleNotification> {
  const n = await verifyAppleJws(jws) as AppleNotification;
  const about = n.data ?? n.summary;
  if (about?.bundleId !== BUNDLE_ID) throw new Error("andere app");
  checkEnvironment(about.environment);
  if (about.environment === "Production" && about.appAppleId !== APP_APPLE_ID) throw new Error("andere app");
  return n;
}

/** The row for one verified Pro transaction; null when it is not an Owner Pro product. */
export function proRow(tx: AppleTransaction, userId: string, now = Date.now()) {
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
  tx: AppleTransaction,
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
