// Public packages page, as in the approved owner mockup (handover app.jsx packages(), productCard,
// priceTable, founding) with the checkout step for the chosen product (?pakket=). Prices come from
// paidPricing / proPricing / the store; checkout runs through the existing Stripe and store flows.
// In the apps only Owner Pro is sold (store rules, see sellsWebPackages).
import { Fragment, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { SEOHead } from '@/components/seo/SEOHead';
import { Table } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { sendAnalyticsEvent } from '@/lib/cookieConsent';
import { foundingWindowOpen } from '@/lib/paidPricing';
import { sellsWebPackages } from '@/lib/native';
import { useProPrices } from '@/hooks/useProPrices';
import { PublicOwnerShell } from '@/components/eigenaar/PublicOwnerShell';
import { B, Box, Heading } from '@/components/eigenaar/ui';
import { AANBOD, PAID, type Key } from '@/components/eigenaar/pakketten/aanbod';
import { Founding, PaidLabel, Price, StartPrice } from '@/components/eigenaar/pakketten/parts';
import { Checkout, type PkgRestaurant } from '@/components/eigenaar/pakketten/Checkout';

const GROUPS: [string, Key[]][] = [
  ['Pakketten', ['gratis', 'pro', 'groei', 'dominant']],
  ['Losse plekken', ['uit', 'top', 'collectie', 'stad', 'nieuws', 'vraag']],
  ['Diensten en extra’s', ['event', 'tags', 'menu']],
];
/** ?pakket= keeps the real package names used in existing links (dashboard, invite page). */
const PARAM: Partial<Record<Key, string>> = { uit: 'uitgelicht', top: 'topplek' };
const fromParam = (v: string | null): Key | null => {
  if (!v) return null;
  const k = (Object.keys(PARAM) as Key[]).find(x => PARAM[x] === v) ?? v;
  return k in AANBOD && k !== 'gratis' ? (k as Key) : null;
};

export default function PackagesPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const web = sellsWebPackages();
  const proPrices = useProPrices();
  const paramSlug = params.get('slug') || '';
  // A dashboard link with only ?page= opens Uitgelicht for that page, as before.
  const chosen = fromParam(params.get('pakket') ?? (params.get('page') ? 'uitgelicht' : null));
  useEffect(() => { sendAnalyticsEvent('view_packages', {}); }, []);

  const { data: restaurant } = useQuery({
    queryKey: ['packages-restaurant', paramSlug, user?.id],
    queryFn: async (): Promise<PkgRestaurant | null> => {
      let q = supabase.from('restaurants').select('id, slug, name, address, images, cities(name)').eq('is_active', true).limit(1);
      q = paramSlug ? q.eq('slug', paramSlug) : q.eq('claimed_by_owner_id', user!.id);
      const { data } = await q.maybeSingle();
      return data && { id: data.id, slug: data.slug, name: data.name, address: data.address, images: data.images, city: data.cities?.name ?? null };
    },
    enabled: Boolean(paramSlug || user),
  });

  const open = (k: Key) => {
    if (k === 'gratis') { sendAnalyticsEvent('click_package', { package: 'free' }); navigate(restaurant ? `/claim/${restaurant.slug}` : '/claim'); return; }
    sendAnalyticsEvent('click_package', { package: k });
    const next = new URLSearchParams(params);
    next.set('pakket', PARAM[k] ?? k);
    next.delete('page');
    setParams(next);
    window.scrollTo({ top: 0 });
  };
  const back = () => {
    const next = new URLSearchParams(params);
    next.delete('pakket');
    next.delete('page');
    setParams(next);
  };

  const groups = web ? GROUPS : [['Pakketten', ['gratis', 'pro']] as [string, Key[]]];
  const cta = (k: Key) => (k === 'gratis' ? 'Claim gratis' : k === 'top' || k === 'vraag' ? 'Bekijk bieden' : 'Bekijk ' + AANBOD[k][0]);

  return (
    <PublicOwnerShell>
      <SEOHead title="Pakketten en prijzen voor restaurants | Dishloopr" description="Claimen is gratis. Owner Pro, Groei en Dominant, plus losse plekken: Topplek, Uitgelicht, Collectieplek, Stadsspotlight en de nieuwsbrief in je stad." />
      {chosen && (web || chosen === 'pro') ? (
        <Checkout k={chosen} restaurant={restaurant} back={back} />
      ) : (
        <div className="stack">
          <Heading title="Pakketten en prijzen" sub="Claimen is gratis. Kies alleen extra’s die bij je restaurant passen.">
            {web && <button className="link" type="button" onClick={() => navigate('/voor-restaurants/plekken-en-bieden')}>Plekken en bieden<ArrowRight size={15} /></button>}
          </Heading>
          {groups.map(([label, ids], j) => (
            <Fragment key={label}>
              <section className="stack">
                <h2>{label}</h2>
                {j === 0 ? (
                  <div className={'productGrid ' + (ids.length === 4 ? 'four' : '')}>
                    {ids.map(k => (
                      <div className="product" key={k}>
                        <div className="productName">
                          <h3>{AANBOD[k][0]}</h3>
                          {PAID.includes(k) && <PaidLabel />}
                        </div>
                        <p>{AANBOD[k][1]}</p>
                        {k === 'pro' && !web ? <Price value={proPrices.monthly} note={proPrices.vatNote} /> : <StartPrice k={k} />}
                        <B kind={k === 'pro' ? 'primary' : 'outline'} onClick={() => open(k)}>
                          {cta(k)}
                          <ArrowRight size={17} />
                        </B>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Box cls="priceTable">
                    <Table aria-label="Plekken en diensten">
                      <thead>
                        <tr><th>Naam</th><th>Wat je krijgt</th><th>Prijs</th><th>Keuze</th></tr>
                      </thead>
                      <tbody>
                        {ids.map(k => (
                          <tr key={k}>
                            <th scope="row">
                              <h3>{AANBOD[k][0]}</h3>
                              {PAID.includes(k) && <PaidLabel />}
                            </th>
                            <td><p>{AANBOD[k][1]}</p></td>
                            <td><StartPrice k={k} /></td>
                            <td>
                              <B onClick={() => open(k)} aria-label={'Bekijk ' + AANBOD[k][0]}>
                                {k === 'top' || k === 'vraag' ? 'Bekijk bieden' : 'Bekijken'}
                                <ArrowRight size={17} />
                              </B>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  </Box>
                )}
              </section>
              {j === 0 && web && foundingWindowOpen() && <Founding />}
            </Fragment>
          ))}
          <p>
            {web
              ? 'Alle bedragen zijn exclusief btw. De prijs van een plek kan per gerecht en stad verschillen.'
              : 'Owner Pro koop je in de app. Je ziet de prijs inclusief btw in je appwinkel.'}
          </p>
        </div>
      )}
    </PublicOwnerShell>
  );
}
