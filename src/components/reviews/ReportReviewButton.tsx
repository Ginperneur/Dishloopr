import { useState } from 'react';
import { Flag } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

/**
 * Lets any visitor flag a review (App Store guideline 1.2 for user content). The report
 * lands in the Admin contact inbox as a complaint, next to the AI pre-moderation.
 */
export function ReportReviewButton({ reviewId, restaurantName }: { reviewId: string; restaurantName?: string }) {
  const { user } = useAuth();
  const confirm = useConfirm();
  const [sent, setSent] = useState(false);

  const report = async () => {
    const ok = await confirm({
      title: 'Review melden?',
      description: 'We bekijken deze review binnen 24 uur en halen hem weg als hij ongepast is.',
      confirmLabel: 'Melden',
    });
    if (!ok) return;
    const { error } = await supabase.from('contact_messages' as never).insert({
      name: 'Melding review',
      email: user?.email ?? 'melding@dishloopr.com',
      subject: `Review gemeld${restaurantName ? ` bij ${restaurantName}` : ''}`,
      message: `Review ${reviewId} is gemeld als ongepast. Controleer en verwijder hem zo nodig.`,
      category: 'klacht',
      user_id: user?.id ?? null,
    } as never);
    if (error) { toast.error('Melden lukte niet. Probeer het later opnieuw.'); return; }
    setSent(true);
    toast.success('Bedankt, we bekijken deze review.');
  };

  return (
    <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-muted-foreground" disabled={sent} onClick={report} aria-label="Review melden">
      <Flag className="h-4 w-4" />
      <span className="hidden sm:inline">{sent ? 'Gemeld' : 'Melden'}</span>
    </Button>
  );
}
