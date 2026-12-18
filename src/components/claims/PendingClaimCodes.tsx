import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { ClaimCodeForm, claimCall, type ClaimCodeState } from './ClaimCodeForm';
import { isClaimInReview } from '@/types/claims';

// Open claims of the signed-in user: domain-mail claims get the code form, other
// submitted claims (manual proof, payment) a status line. `fallback` shows when there are none.
export function PendingClaimCodes({ fallback }: { fallback?: ReactNode }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [claims, setClaims] = useState<(ClaimCodeState & { name: string })[]>([]);
  const [inReview, setInReview] = useState<{ id: string; name: string }[]>([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (!user) return;
    let live = true;
    void (async () => {
      const { data } = await supabase.from('restaurant_claims').select('id, restaurant_id, status, verification_method, verification_proof, restaurants(name)').eq('user_id', user.id).in('status', ['pending', 'email_verified', 'phone_verified']);
      const rows = data || [];
      const states = await Promise.all(rows.filter(row => row.verification_method === 'domain_email').map(async row => {
        try { return { ...await claimCall({ action: 'code_status', claimId: row.id }), name: row.restaurants?.name || 'Restaurant' }; } catch { return null; }
      }));
      if (!live) return;
      setClaims(states.filter((row): row is ClaimCodeState & { name: string } => row !== null));
      setInReview(rows.filter(row => row.verification_method !== 'domain_email' && isClaimInReview(row)).map(row => ({ id: row.id, name: row.restaurants?.name || 'Je restaurant' })));
      setLoaded(true);
    })();
    return () => { live = false; };
  }, [user]);
  if (!loaded) return null;
  if (fallback && claims.length === 0 && inReview.length === 0) return <>{fallback}</>;
  return <>
    {inReview.map(claim => <section key={claim.id} className="border-b py-6 space-y-2">
      <h2 className="text-xl font-bold">Claim in behandeling</h2><p>{claim.name}</p>
      <p className="text-muted-foreground">We controleren je aanvraag binnen 2 werkdagen. Je krijgt een mail zodra je restaurant in je dashboard staat.</p>
    </section>)}
    {claims.map(claim => <section key={claim.id} className="border-b py-6 space-y-3">
      <h2 className="text-xl font-bold">Claim in behandeling</h2><p>{claim.name}</p>
      <ClaimCodeForm initial={claim} onVerified={() => { setClaims(rows => rows.filter(row => row.id !== claim.id)); navigate('/owner-dashboard?welcome=1'); window.location.reload(); }} />
    </section>)}
  </>;
}
