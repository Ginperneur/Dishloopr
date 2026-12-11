import { supabase } from '@/integrations/supabase/client';
import { getEmptyRestaurantIds } from '@/lib/listableRestaurants';

export interface RestaurantNameHit {
  id: string;
  name: string;
  slug: string;
  cuisine_primary: string | null;
  cuisines: string[] | null;
  claimed_by_owner_id: string | null;
  rating: number;
}

/**
 * Restaurants whose name contains the search term ("samen" finds "Samen Oisterwijk").
 * Order: the term as a whole word in the name, then claimed restaurants, then names that start
 * with it, then rating. Restaurants without approved dishes stay out, like everywhere in search.
 */
export async function searchRestaurantsByName(term: string, cityId?: string | null, limit = 50): Promise<RestaurantNameHit[]> {
  const q = term.trim().toLowerCase();
  if (q.length < 2) return [];
  let query = supabase
    .from('restaurants')
    .select('id, name, slug, cuisine_primary, cuisines, claimed_by_owner_id, rating')
    .eq('is_active', true)
    .ilike('name', `%${q.replace(/[\\%_]/g, m => `\\${m}`)}%`)
    // Claimed first so they are never cut off by the limit.
    .order('claimed_by_owner_id', { ascending: true, nullsFirst: false })
    .order('rating', { ascending: false })
    .limit(limit);
  if (cityId && cityId !== 'all') query = query.eq('city_id', cityId);
  const [{ data, error }, empty] = await Promise.all([query, getEmptyRestaurantIds()]);
  if (error) throw error;

  const word = new RegExp(`(^|[^\\p{L}\\p{N}])${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}\\p{N}])`, 'u');
  const rank = (r: RestaurantNameHit) => {
    const name = r.name.toLowerCase();
    return (word.test(name) ? 0 : 4) + (r.claimed_by_owner_id ? 0 : 2) + (name.startsWith(q) ? 0 : 1);
  };
  return ((data ?? []) as RestaurantNameHit[])
    .filter(r => !empty.has(r.id))
    .sort((a, b) => rank(a) - rank(b) || Number(b.rating) - Number(a.rating));
}
