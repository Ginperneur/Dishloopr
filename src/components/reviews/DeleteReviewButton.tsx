import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

/** Shown to the author only; the database refuses anyone else. Dish stars and votes go along. */
export function DeleteReviewButton({ reviewId, photos, onDeleted }: { reviewId: string; photos?: string[] | null; onDeleted?: () => void }) {
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    if (!await confirm({
      title: 'Je review verwijderen?',
      description: 'Je review, je sterren en je foto’s verdwijnen definitief.',
      confirmLabel: 'Verwijderen',
      destructive: true,
    })) return;
    setBusy(true);
    const { data, error } = await supabase.from('reviews').delete().eq('id', reviewId).select('id');
    setBusy(false);
    if (error || !data?.length) { toast.error('Verwijderen lukte niet. Probeer het opnieuw.'); return; }
    const files = (photos ?? []).map((url) => url.split('/review-photos/')[1]).filter(Boolean).map(decodeURIComponent);
    if (files.length) await supabase.storage.from('review-photos').remove(files);
    toast.success('Je review is verwijderd.');
    onDeleted?.();
  };

  return (
    <Button type="button" variant="ghost" size="sm" className="h-8 gap-1.5 text-muted-foreground" disabled={busy} onClick={remove} aria-label="Je review verwijderen">
      <Trash2 className="h-4 w-4" />
      <span className="hidden sm:inline">Verwijderen</span>
    </Button>
  );
}
