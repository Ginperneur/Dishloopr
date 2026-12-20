import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useAdminCheck } from '@/hooks/useAdminCheck';
import { summarizeMetrics } from '@/lib/metricRules';
import type { Database } from '@/integrations/supabase/types';

type Restaurant = Database['public']['Tables']['restaurants']['Row'];
type Review = Database['public']['Tables']['reviews']['Row'];

export interface OwnerAnalytics {
  impressions: number;
  routeClicks: number;
  topDishes: { dish: string; count: number }[];
  totalViews: number;
  totalClicks: number;
  websiteClicks: number;
  phoneClicks: number;
  reservationClicks: number;
  viewsByDay: { date: string; count: number }[];
}

export interface ReviewWithProfile extends Review {
  profile?: { name: string | null };
}

export function useOwnerDashboard() {
  const { user } = useAuth();
  const { isAdmin } = useAdminCheck();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [selectedRestaurant, setSelectedRestaurant] = useState<Restaurant | null>(null);
  const [reviews, setReviews] = useState<ReviewWithProfile[]>([]);
  const [analytics, setAnalytics] = useState<OwnerAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  // A failed read must not look like an owner without restaurants.
  const [failed, setFailed] = useState(false);
  const [cityName, setCityName] = useState<string>('');
  const selectedId = useRef<string>();
  selectedId.current = selectedRestaurant?.id;
  // The chosen restaurant survives a reload or direct link, per user; an id no longer in the list falls back to the first.
  const storeKey = user ? 'dl_owner_restaurant_' + user.id : '';
  const pick = (list: Restaurant[]) => {
    let id: string | null = null;
    try { id = localStorage.getItem(storeKey); } catch { /* storage unavailable */ }
    return list.find(r => r.id === id) ?? list[0];
  };

  useEffect(() => {
    if (!storeKey || !selectedRestaurant) return;
    try { localStorage.setItem(storeKey, selectedRestaurant.id); } catch { /* storage unavailable */ }
  }, [storeKey, selectedRestaurant?.id]);

  useEffect(() => {
    if (user) {
      fetchOwnerRestaurants();
    }
  }, [user, isAdmin]);

  useEffect(() => {
    if (selectedRestaurant) {
      setAnalytics(null);
      fetchRestaurantData(selectedRestaurant.id);
      fetchCityName(selectedRestaurant.city_id);
    }
  }, [selectedRestaurant]);

  const fetchCityName = async (cityId: string) => {
    const { data } = await supabase
      .from('cities')
      .select('name')
      .eq('id', cityId)
      .single();
    setCityName(data?.name || '');
  };

  const fetchOwnerRestaurants = async () => {
    if (!user) return;
    setFailed(false);

    // Admin can see all restaurants
    if (isAdmin) {
      // Paginate to bypass the 1000 row PostgREST limit (admins may manage 1000+ restaurants).
      const pageSize = 300;
      let from = 0;
      const all: Restaurant[] = [];
      while (true) {
        const { data: batch, error } = await supabase
          .from('restaurants')
          .select('*')
          .order('name')
          .range(from, from + pageSize - 1);
        if (error) { setFailed(true); setLoading(false); return; }
        if (!batch || batch.length === 0) break;
        all.push(...batch);
        if (batch.length < pageSize) break;
        from += pageSize;
      }
      if (all.length > 0) {
        setRestaurants(all);
        setSelectedRestaurant(pick(all));
      }
      setLoading(false);
      return;
    }

    // Link team invitations for this confirmed email first, so a new team member sees the restaurant.
    await (supabase as any).rpc('accept_team_invites').then(() => undefined, () => undefined);

    // Fetch via claimed_by_owner_id, in a fixed order so "the first restaurant" is the same on every load
    const { data: claimedData, error: claimedError } = await supabase
      .from('restaurants')
      .select('*')
      .eq('claimed_by_owner_id', user.id)
      .order('id');

    // Also fetch via restaurant_managers for users with manager roles
    const { data: managerData, error: managerError } = await supabase
      .from('restaurant_managers')
      .select('restaurant_id')
      .eq('user_id', user.id);
    // And via accepted team membership (restaurant_team_members; access needs Owner Pro, checked below).
    const { data: teamData, error: teamError } = await (supabase as any)
      .from('restaurant_team_members')
      .select('restaurant_id')
      .eq('user_id', user.id)
      .eq('status', 'accepted')
      .neq('role', 'owner');
    if (claimedError || managerError || teamError) { setFailed(true); setLoading(false); return; }
    const teamIds = new Set<string>((teamData ?? []).map((t: { restaurant_id: string }) => t.restaurant_id));

    let allRestaurants = claimedData || [];

    // Fetch restaurants from manager assignments that aren't already in the list
    if ((managerData && managerData.length > 0) || teamIds.size > 0) {
      const managerRestaurantIds = [...new Set([...(managerData ?? []).map(m => m.restaurant_id), ...teamIds])]
        .filter(id => !allRestaurants.some(r => r.id === id));

      if (managerRestaurantIds.length > 0) {
        const { data: extraRestaurants, error: extraError } = await supabase
          .from('restaurants')
          .select('*')
          .in('id', managerRestaurantIds)
          .order('id');
        if (extraError) { setFailed(true); setLoading(false); return; }

        if (extraRestaurants) {
          // A team-only restaurant shows while it is verified and has Owner Pro, the same rule as is_team_member.
          const visible = extraRestaurants.filter(x => !teamIds.has(x.id) || (managerData ?? []).some(m => m.restaurant_id === x.id)
            || (x.claim_status === 'verified_owner' && (x.owner_tier === 'pro' || x.owner_pro_override)));
          allRestaurants = [...allRestaurants, ...visible];
        }
      }
    }

    if (allRestaurants.length > 0) {
      setRestaurants(allRestaurants);
      setSelectedRestaurant(pick(allRestaurants));
    }
    setLoading(false);
  };

  const fetchRestaurantData = async (restaurantId: string) => {
    const statsPromise = Promise.resolve(supabase.rpc('restaurant_stats_summary', { p_restaurant_id: restaurantId, p_days: 30 }))
      .then(({ data, error }) => {
        if (selectedId.current === restaurantId) setAnalytics(!error && data ? summarizeMetrics(data) : null);
      }).catch(() => { if (selectedId.current === restaurantId) setAnalytics(null); });
    // Fetch reviews
    const { data: reviewData } = await supabase
      .from('reviews')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false });

    if (reviewData) {
      // Fetch profiles using public_profiles view (no RLS restrictions)
      const userIds = [...new Set(reviewData.map(r => r.user_id))];
      const { data: profiles } = await supabase
        .from('public_profiles')
        .select('id, name')
        .in('id', userIds);
      
      const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);
      
      setReviews(reviewData.map(review => ({
        ...review,
        profile: profileMap.get(review.user_id) as { name: string | null } | undefined
      })));
    }

    await statsPromise;

  };

  const respondToReview = async (reviewId: string, response: string) => {
    const { error } = await supabase
      .from('reviews')
      .update({ 
        owner_response: response,
        owner_response_at: new Date().toISOString()
      })
      .eq('id', reviewId);

    if (error) {
      console.error('Error responding to review:', error);
      return false;
    }

    // Refresh reviews
    if (selectedRestaurant) {
      fetchRestaurantData(selectedRestaurant.id);
    }
    return true;
  };

  return {
    restaurants,
    selectedRestaurant,
    setSelectedRestaurant,
    reviews,
    analytics,
    loading,
    failed,
    reload: () => { setLoading(true); void fetchOwnerRestaurants(); },
    respondToReview,
    cityName
  };
}
