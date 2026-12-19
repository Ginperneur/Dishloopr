// Sends the team invitation mail for a pending restaurant_team_members row. Only the verified owner of
// the restaurant may trigger it; the row itself is written by the owner under RLS and the guard
// trigger (Pro only, pending, at most 10 per day). One mail per invitation (idempotency key).
import { createClient } from "npm:@supabase/supabase-js@2.118.0";
import { getCaller } from "../_shared/auth.ts";
import { sendTemplateEmail } from "../_shared/transactional-email-templates/send-email.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const user = await getCaller(req);
    if (!user) return json({ error: "Log opnieuw in" }, 401);
    const { member_id } = await req.json().catch(() => ({}));
    if (typeof member_id !== "string" || !/^[0-9a-f-]{36}$/i.test(member_id)) return json({ error: "Ongeldige uitnodiging" }, 400);

    const db = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    const { data: m } = await db.from("restaurant_team_members")
      .select("id, restaurant_id, invited_email, status, role, invited_at").eq("id", member_id).maybeSingle();
    if (!m || m.role === "owner") return json({ error: "Uitnodiging niet gevonden" }, 404);
    const { data: owns } = await db.rpc("is_verified_owner", { _user_id: user.id, _restaurant_id: m.restaurant_id });
    if (owns !== true) return json({ error: "Alleen de eigenaar kan uitnodigen" }, 403);
    if (m.status !== "pending") return json({ sent: false, reason: "already_accepted" });

    const { data: r } = await db.from("restaurants").select("name").eq("id", m.restaurant_id).single();
    const site = (Deno.env.get("SITE_URL") ?? "https://dishloopr.com").replace(/\/$/, "");
    const result = await sendTemplateEmail("team-invite", m.invited_email, {
      templateData: { restaurantName: r?.name ?? "je restaurant", email: m.invited_email, loginUrl: `${site}/login?redirect=${encodeURIComponent("/eigenaar")}` },
      idempotencyKey: `team-invite-${m.id}-${m.invited_at}`,
    });
    return json(result);
  } catch (e) {
    console.error("send-team-invite", e instanceof Error ? e.message : e);
    return json({ sent: false, reason: "send_failed" }, 502);
  }
});
