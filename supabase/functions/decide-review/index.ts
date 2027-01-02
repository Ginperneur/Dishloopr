// A moderator keeps or removes a review. moderate_review() checks the role and the reason and stores the
// decision; this function then mails everyone who reported it and, after a removal, the author.
// A failed mail never undoes the decision: the answer says how many did not go out.
import { createClient } from "npm:@supabase/supabase-js@2.118.0";
import { getCaller, serviceClient } from "../_shared/auth.ts";
import { REVIEW_REASONS } from "../_shared/reviewReasons.ts";
import { sendTemplateEmail } from "../_shared/transactional-email-templates/send-email.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

interface Decision {
  restaurant: string | null;
  author_id: string | null;
  reports: { id: string; reporter_id: string | null; reporter_email: string | null }[];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (!await getCaller(req)) return json({ error: "Log opnieuw in" }, 401);
  const { reviewId, remove, reason } = await req.json().catch(() => ({}));
  if (typeof reviewId !== "string" || !/^[0-9a-f-]{36}$/i.test(reviewId) || typeof remove !== "boolean") {
    return json({ error: "Ongeldige aanvraag" }, 400);
  }

  // As the caller, so the database itself checks that this is a moderator.
  const asCaller = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_ANON_KEY") ?? "", {
    auth: { persistSession: false },
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data, error } = await asCaller.rpc("moderate_review", { p_review_id: reviewId, p_remove: remove, p_reason: remove ? reason : null });
  if (error) return json({ error: error.message }, error.code === "42501" ? 403 : 400);

  const d = data as Decision;
  const admin = serviceClient();
  const templateData = {
    restaurantName: d.restaurant ?? undefined,
    removed: remove,
    reason: remove ? REVIEW_REASONS[reason as keyof typeof REVIEW_REASONS] : undefined,
  };
  const emailOf = async (userId: string) => (await admin.auth.admin.getUserById(userId)).data.user?.email ?? null;
  let sent = 0, failed = 0;
  const mail = async (template: string, key: string, to: () => Promise<string | null>) => {
    try {
      const address = await to();
      if (!address) return;
      await sendTemplateEmail(template, address, { templateData, idempotencyKey: key });
      sent++;
    } catch (e) {
      failed++;
      console.error("decide-review mail", template, e instanceof Error ? e.message : e);
      return;
    }
    return true;
  };

  for (const r of d.reports) {
    const ok = await mail("review-reported", `review-report-${r.id}`, async () => r.reporter_id ? await emailOf(r.reporter_id) : r.reporter_email);
    // A visitor's address was only kept for this one mail.
    if (ok && r.reporter_email) await admin.from("review_reports").update({ reporter_email: null }).eq("id", r.id);
  }
  if (d.author_id) await mail("review-removed", `review-removed-${reviewId}-${Date.now()}`, () => emailOf(d.author_id!));
  return json({ ok: true, sent, failed });
});
