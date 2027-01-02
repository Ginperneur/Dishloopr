import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import type { Database } from '@/integrations/supabase/types';
import { reviewSchema, validateWithErrors } from '@/lib/validations';

type Review = Database['public']['Tables']['reviews']['Row'];
type ReviewInsert = Database['public']['Tables']['reviews']['Insert'];
export interface ReviewWithProfile extends Review {
  profile?: {
    name: string | null;
    avatar_url: string | null;
    reviewer_level: string | null;
    total_reviews: number | null;
  };
  helpful_count?: number;
  user_has_voted?: boolean;
  /** Stars per dish from the menu that this review rates (dish_ratings). */
  dishRatings?: { dishId: string; dishName: string; rating: number }[];
}

/** What a guest sends: a review about the restaurant, or only about dishes from the menu. */
export interface ReviewSubmission {
  aboutRestaurant: boolean;
  rating?: number;
  title?: string;
  body?: string;
  photos?: string[];
  dishRatings?: { dishId: string; rating: number }[];
  /** Service, sfeer and prijs-kwaliteit, 1 to 5, only for a review about the restaurant. */
  aspects?: { service?: number; atmosphere?: number; value?: number };
}

export function useReviews(restaurantId: string | undefined) {
  const { user } = useAuth();
  const [reviews, setReviews] = useState<ReviewWithProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (restaurantId) {
      fetchReviews();
    }
  }, [restaurantId, user]);

  const fetchReviews = async () => {
    if (!restaurantId) return;

    setLoading(true);
    const { data, error } = await supabase
      .from('reviews')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .eq('status', 'published')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching reviews:', error);
      setLoading(false);
      return;
    }

    if (data) {
      // Fetch profiles separately
      const userIds = [...new Set(data.map(r => r.user_id))];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, name, avatar_url, reviewer_level, total_reviews')
        .in('id', userIds);
      
      const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);

      // Fetch helpful vote counts
      const reviewIds = data.map(r => r.id);
      const { data: voteCounts } = await supabase
        .from('helpful_votes')
        .select('review_id')
        .in('review_id', reviewIds);

      // Count votes per review
      const voteCountMap = new Map<string, number>();
      voteCounts?.forEach(vote => {
        voteCountMap.set(vote.review_id, (voteCountMap.get(vote.review_id) || 0) + 1);
      });

      // Dish ratings of these reviews, with the dish names, for the dish filter.
      const { data: dishRows } = await supabase
        .from('dish_ratings')
        .select('review_id, dish_id, rating, dishes:dish_id (name)')
        .in('review_id', reviewIds);
      const dishMap = new Map<string, NonNullable<ReviewWithProfile['dishRatings']>>();
      for (const row of (dishRows ?? []) as Array<{ review_id: string; dish_id: string; rating: number; dishes: { name: string } | null }>) {
        const list = dishMap.get(row.review_id) ?? [];
        list.push({ dishId: row.dish_id, dishName: row.dishes?.name ?? 'Gerecht', rating: row.rating });
        dishMap.set(row.review_id, list);
      }

      // Check if current user has voted
      let userVotes = new Set<string>();
      if (user) {
        const { data: userVoteData } = await supabase
          .from('helpful_votes')
          .select('review_id')
          .eq('user_id', user.id)
          .in('review_id', reviewIds);
        
        userVotes = new Set(userVoteData?.map(v => v.review_id) || []);
      }
      
      setReviews(data.map(review => ({
        ...review,
        profile: profileMap.get(review.user_id) as ReviewWithProfile['profile'],
        helpful_count: voteCountMap.get(review.id) || 0,
        user_has_voted: userVotes.has(review.id),
        dishRatings: dishMap.get(review.id) ?? [],
      })));
    }
    setLoading(false);
  };

  const submitReview = async (input: ReviewSubmission) => {
    if (!user) {
      toast.error('Log in om een review te schrijven');
      return false;
    }

    if (!restaurantId) return false;

    // A review only about dishes carries the average of its dish stars, because reviews.rating is
    // required; about_restaurant = false keeps it out of the restaurant's own score.
    const dishStars = input.dishRatings ?? [];
    const data = {
      ...input,
      rating: input.aboutRestaurant || !dishStars.length
        ? input.rating ?? 0
        : Math.round(dishStars.reduce((s, d) => s + d.rating, 0) / dishStars.length),
    };

    // Validate input
    const validation = validateWithErrors(reviewSchema, data);
    if (!validation.success) {
      for (const err of validation.errors) {
        toast.error(err);
      }
      return false;
    }

    setSubmitting(true);
    const validatedData = validation.data;

    // AI moderation check (a dish review with stars only has no text to check)
    let reviewStatus: 'published' | 'flagged' = 'published';
    const hasText = Boolean(`${validatedData.title ?? ''}${validatedData.body ?? ''}`.trim());
    if (hasText) try {
      const { data: mod, error: modError } = await supabase.functions.invoke('moderate-review', {
        body: {
          title: validatedData.title ?? '',
          body: validatedData.body ?? '',
          rating: validatedData.rating,
        },
      });

      if (modError) {
        console.error('Moderation error:', modError);
      } else if (mod?.decision === 'block') {
        toast.error(
          mod.reason
            ? `Review geweigerd: ${mod.reason}`
            : 'Review bevat ongepaste inhoud en is geweigerd.'
        );
        setSubmitting(false);
        return false;
      } else if (mod?.decision === 'flag') {
        reviewStatus = 'flagged';
      }
    } catch (e) {
      console.error('Moderation invocation failed:', e);
      // Fail open: still allow but flag for safety
      reviewStatus = 'flagged';
    }

    const review: ReviewInsert = {
      restaurant_id: restaurantId,
      user_id: user.id,
      rating: validatedData.rating,
      title: validatedData.title || null,
      body: validatedData.body || null,
      photos: validatedData.photos || [],
      status: reviewStatus,
      about_restaurant: validatedData.aboutRestaurant,
      ...(validatedData.aboutRestaurant && validatedData.aspects ? {
        service_rating: validatedData.aspects.service ?? null,
        atmosphere_rating: validatedData.aspects.atmosphere ?? null,
        value_rating: validatedData.aspects.value ?? null,
      } : {}),
    };

    let { data: insertedReview, error } = await supabase
      .from('reviews')
      .insert(review)
      .select('id')
      .single();
    // Before 20261125095000_dish_reviews.sql has run the new columns are unknown: a restaurant review
    // is then saved without them (a review only about dishes needs the migration).
    if (error && validatedData.aboutRestaurant && /about_restaurant|_rating/.test(error.message ?? '')) {
      const { about_restaurant: _a, service_rating: _s, atmosphere_rating: _t, value_rating: _v, ...legacy } = review;
      ({ data: insertedReview, error } = await supabase.from('reviews').insert(legacy).select('id').single());
    }

    if (error || !insertedReview) {
      console.error('Error submitting review:', error);
      // The database refuses a review by the restaurant's own owner or team.
      toast.error(/eigen restaurant/.test(error?.message ?? '') ? 'Je kunt je eigen restaurant niet beoordelen.' : 'Kon review niet plaatsen');
      setSubmitting(false);
      return false;
    }

    // Submit dish ratings if provided
    if (data.dishRatings && data.dishRatings.length > 0) {
      const dishRatingInserts = data.dishRatings.map(dr => ({
        review_id: insertedReview.id,
        dish_id: dr.dishId,
        rating: dr.rating
      }));

      const { error: drError } = await supabase
        .from('dish_ratings')
        .insert(dishRatingInserts);

      if (drError) {
        console.error('Error submitting dish ratings:', drError);
        // Don't fail the whole review for this
      }
    }

    // Notify restaurant owner (fire-and-forget)
    supabase.functions.invoke('notify-owner-review', {
      body: { reviewId: insertedReview.id }
    }).catch(() => {}); // Don't block on notification failure

    if (reviewStatus === 'flagged') {
      toast.success('Review ontvangen. Een moderator bekijkt hem eerst.');
    } else {
      toast.success('Review geplaatst!');
    }
    await fetchReviews();
    setSubmitting(false);
    return true;
  };

  return { reviews, loading, submitting, submitReview, refetch: fetchReviews };
}
