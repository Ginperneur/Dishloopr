// Checks Owner Pro via Apple: which transactions grant Pro (_shared/applePro.ts).
// Usage from the repo root: deno run -A --config supabase/tests/deno.json supabase/tests/apple-pro.ts
const repo = Deno.args[0] ?? Deno.cwd();
const { proRow, verifyTransaction } = await import(`file://${repo}/supabase/functions/_shared/applePro.ts`);
const now = Date.parse("2026-12-04T12:00:00Z");
const tx = (over: Record<string, unknown>) => ({ productId: "com.dishloopr.app.pro.monthly", originalTransactionId: "200001", expiresDate: now + 86400000, environment: "Sandbox", ...over });
let ok = true;
const check = (label: string, pass: boolean) => { ok &&= pass; console.log(pass ? "PASS" : "FAIL", label); };
check("active monthly", proRow(tx({}), "u1", now)?.status === "active");
check("yearly interval", proRow(tx({ productId: "com.dishloopr.app.pro.yearly" }), "u1", now)?.billing_interval === "yearly");
check("expired is inactive", proRow(tx({ expiresDate: now - 1 }), "u1", now)?.status === "inactive");
check("refunded is inactive", proRow(tx({ revocationDate: now - 1000 }), "u1", now)?.status === "inactive");
check("other product ignored", proRow(tx({ productId: "com.other.app.thing" }), "u1", now) === null);
check("provider apple", proRow(tx({}), "u1", now)?.provider === "apple");
let rejected = false;
try { await verifyTransaction("eyJhbGciOiJFUzI1NiJ9.e30.c2ln"); } catch { rejected = true; }
check("forged signature rejected", rejected);
Deno.exit(ok ? 0 : 1);
