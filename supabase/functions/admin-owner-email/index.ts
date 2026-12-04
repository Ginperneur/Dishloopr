// Admin: change a restaurant's e-mail address on request of the owner.
//   { restaurant_id, email }  sets the owner's login address (when the restaurant is claimed) and the
//   restaurant's contact address for Dishloopr mail. The login change needs the service role, so it
//   cannot run from the browser.
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { getCaller, isAdmin, serviceClient } from "../_shared/auth.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const EMAIL_RE = /^[^\s@<>()]{1,64}@[^\s@<>()]{1,190}\.[a-z]{2,24}$/i;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const db = serviceClient();
  const user = await getCaller(req);
  if (!user) return json({ error: "Unauthorized" }, 401);
  if (!(await isAdmin(db, user.id))) return json({ error: "Forbidden" }, 403);

  const body = await req.json().catch(() => ({}));
  const restaurantId = String(body.restaurant_id ?? "");
  const email = String(body.email ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return json({ error: "Vul een geldig e-mailadres in" }, 400);

  const { data: restaurant } = await db.from("restaurants").select("id, claimed_by_owner_id").eq("id", restaurantId).maybeSingle();
  if (!restaurant) return json({ error: "Restaurant niet gevonden" }, 404);

  let ownerUpdated = false;
  if (restaurant.claimed_by_owner_id) {
    const { error } = await db.auth.admin.updateUserById(restaurant.claimed_by_owner_id, { email, email_confirm: true });
    if (error) {
      const taken = /already (been )?registered|email_exists/i.test(`${error.code ?? ""} ${error.message}`);
      return json({ error: taken ? "Dit e-mailadres hoort al bij een ander account" : error.message }, taken ? 409 : 500);
    }
    await db.from("profiles").update({ email }).eq("id", restaurant.claimed_by_owner_id);
    ownerUpdated = true;
  }

  const { data: contact, error: contactErr } = await db.from("restaurant_contacts")
    .update({ email, updated_at: new Date().toISOString() }).eq("restaurant_id", restaurantId).select("restaurant_id");
  if (contactErr) return json({ error: `Inlogadres ${ownerUpdated ? "aangepast" : "niet aangepast"}, contactadres mislukt: ${contactErr.message}` }, 500);

  return json({ owner_updated: ownerUpdated, contact_updated: (contact?.length ?? 0) > 0 });
});
