import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Flag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ReviewReasonSelect } from './ReviewReasonSelect';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import type { ReviewReason } from '@/lib/reviewReasons';
import { toast } from 'sonner';

/**
 * Lets anyone, the restaurant included, report a review with a fixed reason (App Store guideline 1.2
 * for user content). The review stays visible until a moderator decides in Beheer.
 */
export function ReportReviewButton({ reviewId }: { reviewId: string }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState<ReviewReason | ''>('');
  const [note, setNote] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  const report = async (e: FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!reason) return setError('Kies een reden.');
    if (reason === 'onrechtmatig' && !note.trim()) return setError('Leg uit wat er onrechtmatig is.');
    setBusy(true);
    const { error: failed } = await supabase.rpc('report_review' as never, {
      p_review_id: reviewId, p_reason: reason, p_note: note.trim() || null, p_email: user ? null : email.trim() || null,
    } as never);
    setBusy(false);
    // These three codes carry our own Dutch message, for example "Je hebt deze review al gemeld".
    if (failed) return setError(['22023', '23505', 'P0002'].includes(failed.code) ? `${failed.message}.` : 'Melden lukte niet. Probeer het later opnieuw.');
    setOpen(false);
    setSent(true);
    toast.success('Bedankt, we bekijken deze review.');
  };

  return (
    <>
      <Button type="button" variant="ghost" size="sm" className="h-8 gap-1.5 text-muted-foreground" disabled={sent} onClick={() => setOpen(true)} aria-label="Review melden">
        <Flag className="h-4 w-4" />
        <span className="hidden sm:inline">{sent ? 'Gemeld' : 'Melden'}</span>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto">
          <form className="space-y-4" onSubmit={report}>
            <DialogHeader>
              <DialogTitle>Review melden</DialogTitle>
              <DialogDescription>
                We proberen je melding binnen 24 uur te bekijken. Tot die tijd blijft de review staan. Een negatieve review is geen reden om hem weg te halen.{' '}
                <Link to="/zo-werken-reviews" className="underline">Zo werken reviews</Link>
              </DialogDescription>
            </DialogHeader>
            <ReviewReasonSelect value={reason} onChange={setReason} />
            <label className="block space-y-1.5 text-sm font-medium">
              Toelichting{reason === 'onrechtmatig' ? '' : ' (niet verplicht)'}
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={1000} className="font-normal" />
            </label>
            {user ? (
              <p className="text-sm text-muted-foreground">Je krijgt ons besluit per e-mail.</p>
            ) : (
              <label className="block space-y-1.5 text-sm font-medium">
                E-mailadres voor ons besluit (niet verplicht)
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} className="font-normal" />
              </label>
            )}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Annuleren</Button>
              <Button type="submit" disabled={busy}>Melden</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
