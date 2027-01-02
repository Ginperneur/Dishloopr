import { useState } from 'react';
import { CheckCircle, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ReviewReasonSelect } from '@/components/reviews/ReviewReasonSelect';
import type { ReviewReason } from '@/lib/reviewReasons';

/**
 * The only way Beheer keeps or removes a review. Removing needs a fixed reason; decide-review stores the
 * decision and mails everyone who reported the review, and the author when it was removed.
 */
export function ReviewDecision({ review, reportedReason, onDone }: {
  review: { id: string; status: string; removed_reason?: string | null };
  /** Reason of the oldest open report, if there is one. */
  reportedReason?: ReviewReason;
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReviewReason | ''>('');
  const [busy, setBusy] = useState(false);

  const decide = async (remove: boolean) => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke('decide-review', {
      body: { reviewId: review.id, remove, reason: remove ? reason : undefined },
    });
    setBusy(false);
    if (error || !data?.ok) { toast.error('Het besluit is niet opgeslagen. Probeer het opnieuw.'); return; }
    setOpen(false);
    const mails = data.sent ? ` ${data.sent} ${data.sent === 1 ? 'mail' : 'mails'} verstuurd.` : '';
    toast.success(`${remove ? 'Review weggehaald.' : 'Review staat online.'}${mails}`);
    if (data.failed) toast.warning(`${data.failed} ${data.failed === 1 ? 'mail is' : 'mails zijn'} niet verstuurd. Het besluit staat wel vast.`);
    onDone();
  };

  return (
    <>
      {(review.status !== 'published' || reportedReason) && (
        <Button size="sm" variant="outline" className="text-primary h-8 gap-1.5" disabled={busy} onClick={() => decide(false)}>
          <CheckCircle className="h-4 w-4" />{review.status === 'published' ? 'Laat staan' : 'Zet online'}
        </Button>
      )}
      {!review.removed_reason && (
        <Button size="sm" variant="outline" className="text-destructive h-8 gap-1.5" disabled={busy}
          onClick={() => { setReason(reportedReason ?? ''); setOpen(true); }}>
          <XCircle className="h-4 w-4" />Haal weg
        </Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Review weghalen</DialogTitle>
            <DialogDescription>
              Kies de reden. De schrijver en iedereen die de review meldde krijgen die per mail. Een laag cijfer is geen reden.
            </DialogDescription>
          </DialogHeader>
          <ReviewReasonSelect value={reason} onChange={setReason} />
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Annuleren</Button>
            <Button variant="destructive" disabled={!reason || busy} onClick={() => decide(true)}>Haal weg</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
