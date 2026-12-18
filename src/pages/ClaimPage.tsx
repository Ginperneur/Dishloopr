// Restaurant search of the claim flow, as in the approved owner mockup (handover bron/app.jsx, claims() with p === 'claim').
// Picking a result continues on /claim/:slug, where the owner chooses domain-mail code or manual proof.
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useRestaurantClaims } from '@/hooks/useRestaurantClaims';
import { SEOHead } from '@/components/seo/SEOHead';
import { PublicOwnerShell } from '@/components/eigenaar/PublicOwnerShell';
import { B, Box, Photo, To } from '@/components/eigenaar/ui';
import { ClaimSteps } from '@/components/eigenaar/claim/ClaimSteps';

// Search results come from our own database only (google-places-search with includeGoogle: false).
interface PlaceResult {
  place_id: string;
  name: string;
  address: string;
  is_local?: boolean;
  restaurant_id?: string;
  claim_status?: string;
}

const searchPlaces = async (body: Record<string, unknown>) => {
  const { data, error } = await supabase.functions.invoke('google-places-search', { body: { ...body, includeGoogle: false } });
  if (error) throw error;
  return (data?.results ?? []) as PlaceResult[];
};

export default function ClaimPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { userClaims, canCreateClaim } = useRestaurantClaims();
  // /voor-restaurants hands over the typed name as ?zoek=.
  const [search, setSearch] = useState(() => new URLSearchParams(location.search).get('zoek') ?? '');
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [searched, setSearched] = useState('');
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formErr, setFormErr] = useState('');
  const [canClaim, setCanClaim] = useState(true);

  // Resolve claim-limit boolean (canCreateClaim from the hook is an async function).
  useEffect(() => {
    let active = true;
    if (!user) { setCanClaim(true); return; }
    canCreateClaim().then((allowed) => { if (active) setCanClaim(allowed); }).catch(() => { if (active) setCanClaim(true); });
    return () => { active = false; };
  }, [user, userClaims, canCreateClaim]);

  // /add-restaurant hands over an existing restaurant as ?restaurant=<id>: continue straight to its claim.
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('restaurant');
    if (!user || !id) return;
    supabase.from('restaurants').select('slug').eq('id', id).maybeSingle().then(({ data }) => {
      if (data?.slug) navigate(`/claim/${data.slug}`, { replace: true });
    });
  }, [user, location.search, navigate]);

  // Live search as in the mockup, debounced. One field for name or city: two calls, name matches first.
  useEffect(() => {
    const q = search.trim();
    if (!user || q.length < 2) { setResults([]); setSearched(''); return; }
    let live = true;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        // shortcut: '%' as name matches every name in the city (the function uses ilike); add a city parameter search to the function if it starts escaping wildcards.
        const [byName, byCity] = await Promise.all([searchPlaces({ query: q }), searchPlaces({ query: '%', city: q })]);
        if (!live) return;
        const seen = new Set<string>();
        setResults([...byName, ...byCity].filter((p) => p.is_local && p.restaurant_id && !seen.has(p.restaurant_id) && seen.add(p.restaurant_id)));
        setSearched(q);
      } catch (error) {
        console.error('Search error:', error);
        if (live) setFormErr('Er ging iets mis bij het zoeken. Probeer het opnieuw.');
      } finally {
        if (live) setSearching(false);
      }
    }, 300);
    return () => { live = false; window.clearTimeout(timer); };
  }, [search, user]);

  const claim = async (place: PlaceResult) => {
    setFormErr('');
    // Claims only attach to restaurants already on Dishloopr; new restaurants go through /add-restaurant.
    if (!place.is_local || !place.restaurant_id) {
      toast.info('Dit restaurant staat nog niet op Dishloopr. Voeg het toe als nieuw restaurant.');
      navigate('/add-restaurant');
      return;
    }
    if (place.claim_status === 'verified_owner') {
      setFormErr('Dit restaurant is al geclaimd en geverifieerd. Neem contact op als je denkt dat dit onjuist is.');
      return;
    }
    setBusy(true);
    const { data } = await supabase.from('restaurants').select('slug').eq('id', place.restaurant_id).maybeSingle();
    setBusy(false);
    if (data?.slug) navigate(`/claim/${data.slug}`);
    else setFormErr('Restaurant niet gevonden. Probeer opnieuw te zoeken.');
  };

  const back = () => (location.key !== 'default' ? navigate(-1) : navigate('/voor-restaurants'));

  return (
    <PublicOwnerShell>
      <SEOHead
        title="Claim je restaurant | Dishloopr"
        description="Neem de controle over je Dishloopr-profiel: claim je restaurant, beheer info en foto's en bereik meer gasten."
        noindex
      />
      <div className="narrow claim">
        <button className="link" type="button" onClick={back}>
          <ChevronLeft size={17} />
          Terug
        </button>
        <ClaimSteps idx={0} />
        <Box>
          <div className="pad stack">
            <h1>Zoek je restaurant</h1>
            <p>Controleer het adres voordat je de pagina claimt.</p>
            {!user ? (
              <>
                <p>Log eerst in. Daarna kom je terug op deze pagina.</p>
                <B kind="primary" onClick={() => navigate('/login?redirect=' + encodeURIComponent(location.pathname + location.search))}>
                  Inloggen of registreren
                  <ArrowRight />
                </B>
              </>
            ) : (
              <>
                {!canClaim && (
                  <p className="warning">Je hebt het maximum aantal openstaande claims bereikt. Wacht tot die zijn beoordeeld.</p>
                )}
                <label className="searchfield">
                  <Search size={19} />
                  <input
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setFormErr(''); }}
                    onKeyDown={(e) => { if (e.key === 'Enter' && results.length && !busy) void claim(results[0]); }}
                    aria-label="Restaurant of stad"
                    placeholder="Restaurant of stad"
                  />
                </label>
                <div aria-busy={searching || busy}>
                  {results.map((a) => (
                    <button key={a.place_id} type="button" className="selectVenue" disabled={busy} onClick={() => void claim(a)}>
                      <Photo name={a.name} line={a.address} small />
                      <ChevronRight />
                    </button>
                  ))}
                  {searching && !results.length && <p className="mt" role="status">Zoeken…</p>}
                  {!searching && searched && !results.length && <p className="mt" role="status">Geen restaurant gevonden.</p>}
                </div>
                <To onClick={() => navigate('/add-restaurant')}>Mijn restaurant staat er niet bij</To>
              </>
            )}
            {formErr && <p role="alert" className="error">{formErr}</p>}
          </div>
        </Box>
      </div>
    </PublicOwnerShell>
  );
}
