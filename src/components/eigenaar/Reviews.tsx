// Review rows and the reply dialog of the owner mockup, on real reviews: the reply goes through
// respondToReview, AI suggestions through generate-review-response (Pro), templates from response_templates.
import { useEffect, useState, type FormEvent } from 'react';
import { Check, MessageSquare, Send, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import type { ReviewWithProfile } from '@/hooks/useOwnerDashboard';
import { ReportReviewButton } from '@/components/reviews/ReportReviewButton';
import { B, Rating, Tag } from './ui';

export const reviewer = (r: ReviewWithProfile) => r.profile?.name?.trim() || 'Gast';
const when = (iso: string) => {
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  if (days < 1) return 'Vandaag';
  if (days < 2) return 'Gisteren';
  return d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' }).replace('.', '');
};

export function ReviewItem({ review, full = false, canRespond, onReply }: {
  review: ReviewWithProfile; full?: boolean; canRespond: boolean; onReply: (r: ReviewWithProfile) => void;
}) {
  const who = reviewer(review);
  const text = [review.title, review.body].filter(Boolean).join('. ');
  return (
    <div className="review">
      <div className="split">
        <div className="who">
          <span>{who[0]}</span>
          <div>
            <b>{who}</b>
            <small>{when(review.created_at)}</small>
          </div>
        </div>
        <Rating n={Math.round(Number(review.rating))} />
      </div>
      {text && <p>{text}</p>}
      {!review.owner_response ? (
        canRespond && (
          <B kind={full ? 'primary' : 'outline'} i={MessageSquare} onClick={() => onReply(review)}>
            Beantwoorden
          </B>
        )
      ) : full ? (
        <div className="answer">
          <b>Jouw antwoord</b>
          <p>{review.owner_response}</p>
        </div>
      ) : (
        <Tag t="green">
          <Check />
          Beantwoord
        </Tag>
      )}
      {full && (review.reportStatus === 'open' ? <Tag t="ochre">Gemeld, we bekijken hem</Tag>
        : review.reportStatus === 'kept' ? <Tag>Bekeken, blijft staan</Tag>
        : review.status === 'published' && <ReportReviewButton reviewId={review.id} />)}
    </div>
  );
}

export function ReplyDialog({ review, onClose, onRespond, restaurantId, restaurantName, isPro, onPro }: {
  review: ReviewWithProfile | null;
  onClose: () => void;
  onRespond: (id: string, text: string) => Promise<boolean>;
  restaurantId: string;
  restaurantName: string;
  isPro: boolean;
  onPro: () => void;
}) {
  const [reply, write] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [template, setTemplate] = useState<string | null>(null);

  useEffect(() => {
    write('');
    setErr('');
    if (!review || !isPro) return;
    const bucket = review.rating >= 4 ? 'positive' : review.rating === 3 ? 'neutral' : 'negative';
    supabase.from('response_templates')
      .select('body, sentiment').eq('restaurant_id', restaurantId).order('use_count', { ascending: false })
      .then(({ data }) =>
        setTemplate(data?.find(t => !t.sentiment || t.sentiment === bucket)?.body ?? null));
  }, [review, isPro, restaurantId]);

  if (!review) return null;
  const ai = async () => {
    if (!isPro) return onPro();
    setBusy(true);
    const { data, error } = await supabase.functions.invoke('generate-review-response', {
      body: { reviewText: review.body || review.title || '', rating: review.rating, restaurantName, restaurantId, tone: 'warm' },
    });
    setBusy(false);
    if (error || !data?.response) return setErr('Het AI-antwoord is niet gelukt. Probeer het opnieuw.');
    write(data.response);
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reply.trim()) return setErr('Vul eerst je antwoord in.');
    setBusy(true);
    const ok = await onRespond(review.id, reply.trim());
    setBusy(false);
    if (!ok) return setErr('Je antwoord is niet geplaatst. Probeer het opnieuw.');
    toast.success('Antwoord geplaatst');
    onClose();
  };
  return (
    <Dialog open onOpenChange={v => !v && onClose()}>
      <DialogContent aria-describedby={undefined} className="eig panel antwoord">
        <DialogTitle className="ptitle">Antwoord aan {reviewer(review).split(' ')[0]}</DialogTitle>
        <form className="stack" onSubmit={submit}>
          <div className="answer">
            <b>{reviewer(review)}</b>
            <p>{[review.title, review.body].filter(Boolean).join('. ')}</p>
          </div>
          <label className="field">
            Je openbare antwoord
            <textarea autoFocus id="reactie" name="reply" rows={4} value={reply} placeholder="Schrijf je antwoord…" required
              onChange={e => write(e.target.value)} />
          </label>
          <div className="actions">
            <B type="button" i={Sparkles} kind="plain" disabled={busy} onClick={ai}>
              AI-antwoord{!isPro && ' · Pro'}
            </B>
            <B type="button" kind="plain" disabled={isPro && !template}
              onClick={() => (isPro ? template && write(template) : onPro())}>
              Sjabloon{!isPro && ' · Pro'}
            </B>
          </div>
          {err && <p role="alert">{err}</p>}
          <B kind="primary" i={Send} type="submit" disabled={busy}>
            Antwoord plaatsen
          </B>
        </form>
      </DialogContent>
    </Dialog>
  );
}
