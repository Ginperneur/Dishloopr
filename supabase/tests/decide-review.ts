// Runs the real decide-review function with intercepted requests: nothing is sent or stored.
// Usage from the repo root: deno run -A --config supabase/functions/auth-email-hook/deno.json --no-lock supabase/tests/decide-review.ts
import { REVIEW_REASONS } from "../functions/_shared/reviewReasons.ts";
import { REVIEW_REASONS as APP_REASONS } from "../../src/lib/reviewReasons.ts";
for (const [k, v] of Object.entries({ SUPABASE_URL: "https://db.test", SUPABASE_ANON_KEY: "anon", SUPABASE_SERVICE_ROLE_KEY: "service", RESEND_API_KEY: "test" })) Deno.env.set(k, v);

let decision: unknown, rpcStatus = 200, resendStatus = 200;
// deno-lint-ignore no-explicit-any
let mails: any[] = [], writes: { url: string; auth: string | null; body: any }[] = [];
globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const req = new Request(input, init);
  const reply = (b: unknown, status = 200) => Response.json(b, { status });
  if (req.url.includes("resend.com")) { mails.push(await req.json()); return reply({ id: "x" }, resendStatus); }
  if (req.url.endsWith("/auth/v1/user")) return req.headers.get("Authorization") === "Bearer goed" ? reply({ id: "mod", email: "mod@example.test" }) : reply({ msg: "nee" }, 401);
  if (req.url.includes("/auth/v1/admin/users/")) { const id = req.url.split("/").pop(); return reply({ id, email: `${id}@example.test` }); }
  const body = await req.json().catch(() => null);
  writes.push({ url: req.url, auth: req.headers.get("Authorization"), body });
  if (req.url.includes("/rpc/moderate_review")) return rpcStatus === 200 ? reply(decision) : reply({ code: "42501", message: "Alleen moderators" }, rpcStatus);
  return new Response(null, { status: 204 });
}) as typeof fetch;
let handler!: (req: Request) => Promise<Response>;
// deno-lint-ignore no-explicit-any
(Deno as any).serve = (h: typeof handler) => { handler = h; };
await import("../functions/decide-review/index.ts");

const ID = "00000000-0000-0000-0000-000000000910", OWNER = "00000000-0000-0000-0000-000000000001", AUTHOR = "00000000-0000-0000-0000-000000000002";
const call = async (body: unknown, token = "goed") => {
  mails = []; writes = [];
  const res = await handler(new Request("http://localhost/decide-review", { method: "POST", body: JSON.stringify(body), headers: { Authorization: `Bearer ${token}` } }));
  return { status: res.status, body: await res.json() };
};
let ok = true;
const check = (label: string, pass: boolean, got?: unknown) => { ok &&= pass; console.log(pass ? "PASS" : "FAIL", label, pass ? "" : JSON.stringify(got)); };

check("app and server use the same reasons", JSON.stringify(REVIEW_REASONS) === JSON.stringify(APP_REASONS));
check("signed out is refused", (await call({ reviewId: ID, remove: true, reason: "nep" }, "fout")).status === 401 && writes.length === 0);
check("a broken request is refused", (await call({ reviewId: "x", remove: true })).status === 400 && writes.length === 0);

decision = { restaurant: "Zaak", author_id: AUTHOR, reports: [{ id: "a", reporter_id: OWNER, reporter_email: null }, { id: "b", reporter_id: null, reporter_email: "gast@example.test" }, { id: "c", reporter_id: null, reporter_email: null }] };
let r = await call({ reviewId: ID, remove: true, reason: "privacy" });
check("removal mails both reporters and the author", r.body.sent === 3 && r.body.failed === 0 && mails.map((m) => m.to[0]).join() === `${OWNER}@example.test,gast@example.test,${AUTHOR}@example.test`, r);
check("the decision runs as the moderator, not as the server", writes[0].auth === "Bearer goed" && writes[0].body.p_reason === "privacy", writes[0]);
check("each mail gives the reason", mails.every((m) => m.html.includes("Persoonsgegevens van iemand") && m.text.length > 50));
check("the author is not told who reported", !mails[2].html.includes(OWNER) && !mails[2].html.includes("gast@") && mails[2].subject === "Je review bij Zaak is weggehaald", mails[2].subject);
check("the visitor's address is cleared after its mail", writes.filter((w) => w.url.includes("review_reports")).length === 1 && writes.at(-1)!.url.includes("id=eq.b") && writes.at(-1)!.body.reporter_email === null, writes);
check("no em or en dashes", !/[–—]/.test(mails.map((m) => m.subject + m.html).join("")));

decision = { restaurant: "Zaak", author_id: null, reports: [{ id: "a", reporter_id: OWNER, reporter_email: null }] };
r = await call({ reviewId: ID, remove: false });
check("keeping tells only the reporter that it stays", r.body.sent === 1 && mails[0].html.includes("blijft staan") && writes[0].body.p_reason === null, r);
resendStatus = 500;
r = await call({ reviewId: ID, remove: false });
check("a failed mail is reported, the decision stands", r.status === 200 && r.body.ok && r.body.failed === 1, r);
rpcStatus = 403;
r = await call({ reviewId: ID, remove: true, reason: "nep" });
check("a non-moderator gets 403 and nothing is mailed", r.status === 403 && mails.length === 0, r);
if (!ok) Deno.exit(1);
