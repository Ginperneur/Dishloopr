import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/**
 * The restaurant's own description. Owners write it in Dutch (approved edits land in
 * restaurant_translations, there is no description column on restaurants); a translation in
 * `language` wins when one exists.
 */
export function useRestaurantDescription(restaurantId: string | undefined, language = 'nl') {
  const lang = language.slice(0, 2);
  return useQuery({
    queryKey: ['restaurant-description', restaurantId, lang],
    enabled: !!restaurantId,
    queryFn: async (): Promise<string | null> => {
      const { data, error } = await supabase
        .from('restaurant_translations')
        .select('language_code, description')
        .eq('restaurant_id', restaurantId!)
        .in('language_code', [...new Set([lang, 'nl'])]);
      if (error) throw error;
      const rows = data ?? [];
      const pick = (code: string) => rows.find((r) => r.language_code === code)?.description?.trim();
      return pick(lang) || pick('nl') || null;
    },
  });
}
