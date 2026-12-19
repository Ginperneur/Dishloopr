import type { Page } from '@playwright/test';
import { randomBytes, randomUUID } from 'node:crypto';

// Throwaway owners and guests in the ISOLATED Supabase test project. Every row created here is
// removed again by teardown(); the borrowed restaurant gets its original fields back.
const { TEST_SUPABASE_URL: url = '', TEST_SUPABASE_ANON_KEY: anon = '', TEST_SUPABASE_SERVICE_KEY: service = '' } = process.env;
if (!url || url.includes('uktafmxojymsojqewzuy')) throw new Error('Zet TEST_SUPABASE_URL op het geïsoleerde testproject');
export const ref = new URL(url).hostname.split('.')[0];

export async function api(path: string, init: RequestInit = {}) {
  const res = await fetch(url + path, { ...init, headers: { apikey: service, authorization: `Bearer ${service}`, 'content-type': 'application/json', prefer: 'return=representation', ...init.headers } });
  const body = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${path}: ${res.status} ${JSON.stringify(body)}`);
  return body;
}

async function user(name: string) {
  const email = `eigenaar-proef-${randomUUID().slice(0, 8)}@test.example`;
  const password = randomBytes(18).toString('base64url');
  const id = (await api('/auth/v1/admin/users', { method: 'POST', body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { name } }) })).id as string;
  await api(`/rest/v1/profiles?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify({ name }) }).catch(() => null);
  return { id, email, password };
}

export type Owner = {
  userId: string;
  session: unknown;
  restaurants: { id: string; name: string; slug: string }[];
  teardown: () => Promise<void>;
};

const KEEP = 'id,name,slug,claim_status,claimed_by_owner_id,owner_tier,owner_pro_override,is_active';

/** A verified (default) or unverified owner of `count` active restaurants, with optional guest reviews. */
export async function owner(opts: { verified?: boolean; count?: number; reviews?: [string, number, string, string?][]; pro?: boolean } = {}): Promise<Owner> {
  const { verified = true, count = 1, reviews = [], pro = false } = opts;
  const me = await user('Sofie Vermeer');
  const originals = await api(`/rest/v1/restaurants?select=${KEEP}&is_active=eq.true&claimed_by_owner_id=is.null&order=id&limit=${count}`) as Record<string, unknown>[];
  const guests: string[] = [];
  const reviewIds: string[] = [];
  for (const r of originals) {
    await api(`/rest/v1/restaurants?id=eq.${r.id}`, { method: 'PATCH', body: JSON.stringify({ claimed_by_owner_id: me.id, claim_status: verified ? 'verified_owner' : 'claimed_unverified', owner_pro_override: pro }) });
    if (verified) await api('/rest/v1/restaurant_managers', { method: 'POST', body: JSON.stringify({ restaurant_id: r.id, user_id: me.id, role: 'primary_owner', accepted_at: new Date().toISOString() }) });
  }
  for (const [name, rating, body, response] of reviews) {
    const g = await user(name);
    guests.push(g.id);
    const [row] = await api('/rest/v1/reviews', { method: 'POST', body: JSON.stringify({ restaurant_id: originals[0].id, user_id: g.id, rating, body, status: 'published', owner_response: response ?? null, owner_response_at: response ? new Date().toISOString() : null }) });
    reviewIds.push(row.id);
  }
  const res = await fetch(`${url}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: anon, 'content-type': 'application/json' }, body: JSON.stringify({ email: me.email, password: me.password }) });
  const session = await res.json();
  if (!res.ok) throw new Error('Inloggen mislukt');
  return {
    userId: me.id,
    session,
    restaurants: originals.map(r => ({ id: r.id as string, name: r.name as string, slug: r.slug as string })),
    teardown: async () => {
      for (const id of reviewIds) await api(`/rest/v1/reviews?id=eq.${id}`, { method: 'DELETE' });
      for (const r of originals) {
        const { id, ...rest } = r;
        await api(`/rest/v1/restaurant_managers?restaurant_id=eq.${id}&user_id=eq.${me.id}`, { method: 'DELETE' });
        await api(`/rest/v1/restaurants?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify({ claimed_by_owner_id: rest.claimed_by_owner_id, claim_status: rest.claim_status, owner_pro_override: rest.owner_pro_override, owner_tier: rest.owner_tier }) });
      }
      await api(`/rest/v1/restaurant_claims?user_id=eq.${me.id}`, { method: 'DELETE' });
      for (const id of [me.id, ...guests]) await api(`/auth/v1/admin/users/${id}`, { method: 'DELETE' });
    },
  };
}

/** Opens a path signed in as the owner, with consent and first-run dialogs already dismissed. */
export async function open(page: Page, o: Owner, path: string, opts: { dark?: boolean } = {}) {
  await page.addInitScript(([key, value, dark]) => {
    localStorage.setItem(key, value);
    localStorage.setItem('dl_cookie_consent_v1', 'necessary');
    localStorage.setItem('dl_cookie_consent_v1_date', new Date().toISOString());
    localStorage.setItem('dishloopr-theme', dark ? 'dark' : 'light');
    const id = JSON.parse(value).user.id;
    localStorage.setItem('dishloopr.owner-tour.' + id, 'done');
    localStorage.setItem('onboarding-shown-' + id, 'true');
  }, [`sb-${ref}-auth-token`, JSON.stringify(o.session), opts.dark ? '1' : ''] as const);
  await page.goto(path);
}

/** A signed-in account without restaurants (a colleague to invite), with a confirmed email. */
export async function colleague(name = 'Daan Kramer'): Promise<Owner & { email: string }> {
  const me = await user(name);
  const res = await fetch(`${url}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: anon, 'content-type': 'application/json' }, body: JSON.stringify({ email: me.email, password: me.password }) });
  const session = await res.json();
  if (!res.ok) throw new Error('Inloggen mislukt');
  return {
    userId: me.id, email: me.email, session, restaurants: [],
    teardown: async () => {
      await api(`/rest/v1/restaurant_team_members?invited_email=eq.${encodeURIComponent(me.email)}`, { method: 'DELETE' });
      await api(`/auth/v1/admin/users/${me.id}`, { method: 'DELETE' });
    },
  };
}
