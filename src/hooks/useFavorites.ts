import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

const NONE: string[] = [];

export function useFavorites() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  // One shared query: a page with 100 cards used to fetch the same favorites 100 times.
  const { data: favorites = NONE, isLoading: loading } = useQuery({
    queryKey: ['favorites', user?.id], enabled: !!user, staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('favorites').select('restaurant_id').eq('user_id', user!.id);
      if (error) throw error;
      return data.map(f => f.restaurant_id);
    },
  });
  const setFavorites = useCallback((update: (prev: string[]) => string[]) =>
    queryClient.setQueryData<string[]>(['favorites', user?.id], prev => update(prev ?? [])), [queryClient, user?.id]);

  const toggleFavorite = useCallback(async (restaurantId: string) => {
    if (!user) {
      toast.error('Log in om favorieten op te slaan');
      return;
    }

    const isFav = favorites.includes(restaurantId);

    if (isFav) {
      const { error } = await supabase
        .from('favorites')
        .delete()
        .eq('user_id', user.id)
        .eq('restaurant_id', restaurantId);

      if (error) {
        toast.error('Kon favoriet niet verwijderen');
      } else {
        setFavorites(prev => prev.filter(id => id !== restaurantId));
        toast.success('Verwijderd uit favorieten');
      }
    } else {
      const { error } = await supabase
        .from('favorites')
        .insert({ user_id: user.id, restaurant_id: restaurantId });

      if (error) {
        toast.error('Kon favoriet niet opslaan');
      } else {
        setFavorites(prev => [...prev, restaurantId]);
        toast.success('Toegevoegd aan favorieten');
      }
    }
  }, [user, favorites, setFavorites]);


  const isFavorite = (restaurantId: string) => favorites.includes(restaurantId);

  return { favorites, loading, toggleFavorite, isFavorite };
}
