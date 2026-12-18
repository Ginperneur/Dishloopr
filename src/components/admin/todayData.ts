import { supabase } from '@/integrations/supabase/client';
import type { QueueStat } from './adminQueues';

// Some tables are not in the generated types yet.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

export const TODAY_EXTRAS_KEY = ['admin-today-extras'];

const sinceDays = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

export interface TodayExtras {
  menuMissing: QueueStat;
  claimedRestaurants: number;
  uitgelicht: number;
  ownerPro: number;
  week: { claims: number; users: number; reviews: number; replies: number };
  errors24h: number;
  failedScrapes: number;
}

export async function fetchExtras(): Promise<TodayExtras> {
  const head = { count: 'exact' as const, head: true };
  const weekAgo = sinceDays(7);
  const [
    hiddenMenu, failedScrapes, claimed, uitgelicht, pro,
    wClaimsNew, wClaimsLegacy, wUsers, wReviews, wReplies, errors,
  ] = await Promise.all([
    // restaurants_verborgen is not readable from the browser (RLS), so count it server-side.
    db.rpc('admin_hidden_for_menu_count'),
    db.from('scrape_queue').select('id', head).eq('status', 'failed'),
    supabase.from('restaurants').select('id', head).not('claimed_by_owner_id', 'is', null),
    db.from('package_orders').select('id', head).eq('package', 'founding_partner').in('status', ['active', 'trialing', 'past_due']),
    supabase.from('owner_pro_subscriptions').select('id', head).eq('status', 'active'),
    supabase.from('restaurant_claims').select('id', head).gte('created_at', weekAgo),
    supabase.from('claim_requests').select('id', head).gte('created_at', weekAgo),
    supabase.from('profiles').select('id', head).gte('created_at', weekAgo),
    supabase.from('reviews').select('id', head).gte('created_at', weekAgo),
    db.from('outreach_replies').select('id', head).gte('received_at', weekAgo),
    supabase.from('error_logs').select('id', head).gte('created_at', sinceDays(1)),
  ]);
  return {
    menuMissing: { count: (Number(hiddenMenu.data) || 0) + (failedScrapes.count || 0), oldest: null },
    claimedRestaurants: claimed.count || 0,
    uitgelicht: uitgelicht.count || 0,
    ownerPro: pro.count || 0,
    week: {
      claims: (wClaimsNew.count || 0) + (wClaimsLegacy.count || 0),
      users: wUsers.count || 0,
      reviews: wReviews.count || 0,
      replies: wReplies.count || 0,
    },
    errors24h: errors.count || 0,
    failedScrapes: failedScrapes.count || 0,
  };
}

