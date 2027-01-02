// Runs the real auth-email-hook with a fake key and intercepted requests: nothing is sent.
// Usage from the repo root: deno run -A --config supabase/functions/auth-email-hook/deno.json --no-lock supabase/tests/auth-mail.ts
const repo = Deno.args[0] ?? Deno.cwd();
Deno.env.set("LOVABLE_API_KEY", "test-key");
Deno.env.set("RESEND_API_KEY", "test-resend");

type Sent = { url: string; headers: Headers; body: Record<string, any> };
let sent: Sent[] = [];
let resendStatus = 200;
globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => {
  const url = String(input instanceof Request ? input.url : input);
  sent.push({ url, headers: new Headers(init?.headers), body: JSON.parse(String(init?.body)) });
  return Promise.resolve(Response.json({ id: "x" }, { status: url.includes("resend.com") ? resendStatus : 200 }));
}) as typeof fetch;
let handler!: (req: Request) => Promise<Response>;
(Deno as any).serve = (h: typeof handler) => { handler = h; };
await import(`file://${repo}/supabase/functions/auth-email-hook/index.ts`);

const hmac = async (text: string, secret: string) => {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text));
  return "sha256=" + [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
};
const call = async (action_type: string, secret = "test-key") => {
  sent = [];
  const body = JSON.stringify({ version: "1", type: "auth", run_id: "run-1", data: { action_type, email: "eigenaar@example.test", url: "https://dishloopr.com/auth?token=abc", old_email: null, new_email: "nieuw@example.test", token: "123456" } });
  const ts = String(Math.floor(Date.now() / 1000));
  return await handler(new Request("http://localhost/auth-email-hook", { method: "POST", body, headers: { "x-lovable-timestamp": ts, "x-lovable-signature": await hmac(`${ts}.${body}`, secret) } }));
};

let ok = true;
const check = (label: string, pass: boolean) => { ok &&= pass; console.log(pass ? "PASS" : "FAIL", label); };

for (const type of ["signup", "invite", "magiclink", "recovery", "email_change", "reauthentication"]) {
  const res = await call(type);
  const m = sent[0];
  check(`${type}: one mail, through Resend, from dishloopr.com`, res.status === 200 && sent.length === 1 && m.url === "https://api.resend.com/emails" && m.body.from === "Dishloopr <noreply@dishloopr.com>" && m.body.to[0] === "eigenaar@example.test");
  check(`${type}: carries the ${type === "reauthentication" ? "code" : "link"}`, m.body.html.includes(type === "reauthentication" ? "123456" : "https://dishloopr.com/auth?token=abc") && m.body.text.length > 20);
}
check("a retry has the same idempotency key", sent[0].headers.get("Idempotency-Key") === "auth-run-1");

resendStatus = 500;
const fallback = await call("recovery");
check("Resend down: the Lovable route sends it", fallback.status === 200 && sent.length === 2 && !sent[1].url.includes("resend.com") && sent[1].body.sender_domain === "notify.dishloopr.com" && sent[1].body.to === "eigenaar@example.test");
resendStatus = 200;

const forged = await call("recovery", "wrong-key");
check("a forged request sends nothing and gets 401", forged.status === 401 && sent.length === 0);
const unknown = await call("toString");
check("an unknown mail type sends nothing and gets 400", unknown.status === 400 && sent.length === 0);
if (!ok) Deno.exit(1);
