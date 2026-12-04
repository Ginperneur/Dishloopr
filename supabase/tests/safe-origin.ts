// Checks where Stripe sends a paying owner back to (safeOrigin in _shared/auth.ts).
// Usage from the repo root: deno run -A --config supabase/tests/deno.json supabase/tests/safe-origin.ts
const repo = Deno.args[0] ?? Deno.cwd();
const { safeOrigin } = await import(`file://${repo}/supabase/functions/_shared/auth.ts`);
const req = (origin: string | null) => new Request("https://x.supabase.co/functions/v1/f", { headers: origin ? { origin } : {} });
const cases: [string | null, string][] = [
  ["https://dishloopr.nl", "https://dishloopr.nl"],
  ["capacitor://localhost", "https://dishloopr.com/app"], // iOS app
  ["https://localhost", "https://dishloopr.com/app"], // Android app
  ["http://localhost:8080", "http://localhost:8080"],
  ["https://evil.lovable.app", "https://dishloopr.com"],
  [null, "https://dishloopr.com"],
];
let ok = true;
for (const [origin, want] of cases) { const got = safeOrigin(req(origin)); const pass = got === want; ok &&= pass; console.log(pass ? "PASS" : "FAIL", origin, got); }
Deno.exit(ok ? 0 : 1);
