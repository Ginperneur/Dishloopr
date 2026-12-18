// Personal invite for an owner, as in the approved mockup (handover bron/app.jsx, invite()).
// Real data only: positions from restaurant_positions(), checklist from missingItems(). A restaurant that is
// hidden for its menu is read through claimable_restaurant() and keeps a limited invite with Claim gratis.
import { useEffect, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, Circle } from 'lucide-react';
import { SEOHead } from '@/components/seo/SEOHead';
import { Skeleton } from '@/components/ui/skeleton';
import { B, Box, Heading } from '@/components/eigenaar/ui';
import { PublicOwnerShell } from '@/components/eigenaar/PublicOwnerShell';
import { supabase } from '@/integrations/supabase/client';
import { optimizedImage } from '@/lib/imageUrl';
import { sendAnalyticsEvent } from '@/lib/cookieConsent';
import { missingItems } from '@/lib/inviteChecklist';

type Position = { page_slug: string; dish_name: string; position: number; total: number };
type Invite = {
  hidden: boolean;
  restaurant: { id: string; name: string; slug: string; address: string | null; city: string | null; photo: string | null; claimed: boolean };
  // null: restaurant_positions failed (it can hit the statement timeout); the rest of the invite still shows.
  positions: Position[] | null;
  missing: { key: string; label: string }[];
};

async function loadInvite(slug: string): Promise<Invite | null> {
  const { data: r, error } = await supabase.from('restaurants')
    .select('id, name, slug, address, images, opening_hours, ambience_tags, parking_info, claimed_by_owner_id, city:cities!restaurants_city_id_fkey(name)')
    .eq('slug', slug).eq('is_active', true).maybeSingle();
  if (error) throw error;
  if (!r) {
    // Hidden for an incomplete menu: the public policy hides it, but it stays claimable. No positions,
    // address or photo for anonymous visitors.
    const { data, error: hiddenError } = await supabase.rpc('claimable_restaurant', { p_slug: slug });
    if (hiddenError) throw hiddenError;
    const h = data?.[0];
    if (!h || h.is_active) return null;
    return {
      hidden: true,
      restaurant: { id: h.id, name: h.name, slug: h.slug, address: null, city: null, photo: null, claimed: false },
      positions: [],
      missing: [{ key: 'menu', label: 'Voeg je menu toe' }],
    };
  }
  const [dishes, positions] = await Promise.all([
    supabase.from('restaurant_dishes').select('price').eq('restaurant_id', r.id)
      .in('status', ['approved_by_admin', 'verified_by_owner']),
    supabase.rpc('restaurant_positions', { p_slug: slug }),
  ]);
  if (dishes.error) throw dishes.error;
  return {
    hidden: false,
    restaurant: {
      id: r.id, name: r.name, slug: r.slug, address: r.address, city: r.city?.name ?? null,
      photo: r.images?.[0] ?? null, claimed: Boolean(r.claimed_by_owner_id),
    },
    // Only pages where the restaurant is in the first ten results; the function returns every page
    // (best first) for the Uitgelicht page picker.
    positions: positions.error ? null : (positions.data ?? []).filter(p => p.position <= 10).slice(0, 10),
    missing: missingItems({ dishPrices: (dishes.data ?? []).map(d => d.price), opening_hours: r.opening_hours,
      images: r.images, ambience_tags: r.ambience_tags, parking_info: r.parking_info }),
  };
}

export default function RestaurantInvitePage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['restaurant-invite', slug], queryFn: () => loadInvite(slug) });
  const logged = useRef(false);

  useEffect(() => {
    if (!data || logged.current) return;
    logged.current = true;
    supabase.from('analytics_events').insert({
      event_type: 'claimpagina_bekeken', restaurant_id: data.restaurant.id, metadata: { slug },
    }).then(() => undefined, () => undefined);
  }, [data, slug]);

  const r = data?.restaurant;
  const claim = () => {
    if (!r) return;
    sendAnalyticsEvent('claim_start', { restaurant_slug: r.slug, source: 'claimpagina' });
    navigate(`/claim/${r.slug}`);
  };

  let body;
  if (isLoading) {
    body = (
      <div className="narrow wideInvite" role="status" aria-label="Uitnodiging laden">
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  } else if (isError) {
    body = (
      <div className="narrow">
        <Heading title="Uitnodiging niet geladen" />
        <p role="alert" className="error">Je uitnodiging kon niet worden geladen. Probeer het opnieuw.</p>
        <div className="mt"><B onClick={() => refetch()}>Opnieuw proberen</B></div>
      </div>
    );
  } else if (!data || !r) {
    body = (
      <div className="narrow">
        <Heading title="Restaurant niet gevonden" />
        <B onClick={() => navigate('/')}>Naar de homepage</B>
      </div>
    );
  } else {
    const { hidden } = data;
    body = (
      <div className="narrow wideInvite">
        <div className="inviteTop">
          {r.photo ? (
            <img className="inviteImg" alt="" src={optimizedImage(r.photo, { width: 640 })} width={640} height={480} fetchPriority="high" />
          ) : (
            <span aria-hidden="true" className="inviteImg" style={{ display: 'block', minHeight: 200, background: 'var(--peach)' }} />
          )}
          <div className="pad">
            <div className="kicker">Jouw uitnodiging</div>
            <h1>{r.name}</h1>
            {r.address && <p>{r.address}{r.city && ` · ${r.city}`}</p>}
            {hidden && (
              <p className="warning">Je pagina is verborgen omdat je menu ontbreekt. Je kunt je restaurant wel claimen.</p>
            )}
            <div className="mt">
              {r.claimed ? (
                <>
                  <p>Dit restaurant is al geclaimd.</p>
                  <B kind="primary" onClick={() => navigate('/login')}>Inloggen<ArrowRight /></B>
                </>
              ) : (
                <B kind="primary" onClick={claim}>Claim gratis<ArrowRight /></B>
              )}
            </div>
          </div>
        </div>
        <div className="splitgrid mt">
          <Box title="Hier word je gevonden">
            {hidden ? (
              <p className="pad">Er zijn nog geen actuele posities. Voeg na verificatie je menu toe.</p>
            ) : data.positions === null ? (
              <p className="pad">Je posities zijn nu niet beschikbaar. Probeer het later opnieuw.</p>
            ) : data.positions.length === 0 ? (
              <p className="pad">Je staat nog niet in de eerste tien resultaten van een gerechtpagina.</p>
            ) : (
              <>
                <div className="pad slim">
                  <p>Je gewone positie bij zoekopdrachten in {r.city ?? 'je stad'}.</p>
                </div>
                <div className="positions">
                  {data.positions.map(p => (
                    <div key={p.page_slug}>
                      <b><Link to={`/eten/${p.page_slug}`}>{p.dish_name}</Link></b>
                      <span>Plek {p.position} van {p.total}</span>
                    </div>
                  ))}
                </div>
                <small className="pad note">Alleen gerechten in de eerste tien resultaten.</small>
              </>
            )}
          </Box>
          <div className="stack">
            <Box title="Dit ontbreekt nog">
              <div className="pad checks">
                {data.missing.length === 0 ? (
                  <div><CheckCircle2 />Je profiel is compleet.</div>
                ) : (
                  data.missing.map(m => <div key={m.key}><Circle />{m.label}</div>)
                )}
              </div>
            </Box>
            <Box>
              <div className="pad">
                <h3>Extra zichtbaarheid</h3>
                <p>Je kunt een aparte plek kiezen naast de gewone resultaten.</p>
                <Link className="link" to={`/voor-restaurants/pakketten?slug=${encodeURIComponent(r.slug)}`}>Bekijk pakketten<ArrowRight size={15} /></Link>
              </div>
            </Box>
          </div>
        </div>
        <div className="split mt">
          <Link className="link" to={`/voor-restaurants/afmelden?${new URLSearchParams({ slug: r.slug, naam: r.name })}`}>
            Afmelden of gegevens aanpassen<ArrowRight size={15} />
          </Link>
          <Link className="link" to="/contact">Hulp nodig?<ArrowRight size={15} /></Link>
        </div>
      </div>
    );
  }

  return (
    <PublicOwnerShell>
      <SEOHead title={r ? `${r.name} staat op Dishloopr` : 'Je staat op Dishloopr'} description="Bekijk hoe je restaurant gevonden wordt op Dishloopr." noindex />
      {body}
    </PublicOwnerShell>
  );
}
