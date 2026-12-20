import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { ClaimCodeForm, claimCall, type ClaimCodeState } from './ClaimCodeForm';
import { isClaimInReview } from '@/types/claims';
import { Clock3 } from 'lucide-react';
import { Box } from '@/components/eigenaar/ui';

// Open claims of the signed-in user: domain-mail claims get the code form, other
// submitted claims (manual proof, payment) a status line. `fallback` shows when there are none.
// Names come from verify-claim: a restaurant hidden for its menu is not readable for the claimant.
// `skip` hides the review status of a restaurant whose own screen already shows it.
export function PendingClaimCodes({ fallback, skip }: { fallback?: ReactNode; skip?: string }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [claims, setClaims] = useState<(ClaimCodeState & { name: string })[]>([]);
  const [inReview, setInReview] = useState<{ id: string; restaurantId: string; name: string }[]>([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (!user) return;
    let live = true;
    void (async () => {
      const { data } = await supabase.from('restaurant_claims').select('id, restaurant_id, status, verification_method, verification_proof, restaurants(name)').eq('user_id', user.id).in('status', ['pending', 'email_verified', 'phone_verified']);
      const rows = data || [];
      const states = await Promise.all(rows.filter(row => row.verification_method === 'domain_email').map(async row => {
        try { return await claimCall({ action: 'code_status', claimId: row.id }) as ClaimCodeState & { name: string }; } catch { return null; }
      }));
      const review = await Promise.all(rows.filter(row => row.verification_method !== 'domain_email' && isClaimInReview(row)).map(async row => ({
        id: row.id, restaurantId: row.restaurant_id,
        name: row.restaurants?.name || await claimCall({ action: 'status', restaurantId: row.restaurant_id }).then(s => s.name as string, () => 'Je restaurant'),
      })));
      if (!live) return;
      setClaims(states.filter((row): row is ClaimCodeState & { name: string } => row !== null));
      setInReview(review);
      setLoaded(true);
    })();
    return () => { live = false; };
  }, [user]);
  if (!loaded) return null;
  if (fallback && claims.length === 0 && inReview.length === 0) return <>{fallback}</>;
  return <>
    {inReview.filter(claim => claim.restaurantId !== skip).map(claim => <Box key={claim.id} cls="locked">
      <div className="pad stack">
        <Clock3 size={28} />
        <h2>Je aanvraag is in controle</h2>
        <p><b>{claim.name}</b></p>
        <p>We controleren je aanvraag binnen 2 werkdagen. Je krijgt de uitslag per e-mail.</p>
      </div>
    </Box>)}
    {claims.map(claim => <Box key={claim.id} title="Verder met je code">
      <div className="pad stack">
        <p><b>{claim.name}</b>. Code verstuurd naar {claim.email}. De code is 30 minuten geldig.</p>
        <ClaimCodeForm heading={false} initial={claim} onVerified={() => { setClaims(rows => rows.filter(row => row.id !== claim.id)); navigate('/eigenaar/vandaag?welcome=1'); window.location.reload(); }} />
      </div>
    </Box>)}
  </>;
}
