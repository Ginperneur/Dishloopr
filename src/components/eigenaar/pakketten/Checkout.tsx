// Checkout step of the approved owner mockup (handover app.jsx checkout() and proScreen()), wired to
// the existing flows: create-package-checkout for places and Menuservice, the place_*_bid RPCs for
// bids, useOwnerProCheckout for Pro (Stripe on the web, in-app purchase in the apps). Nothing is
// confirmed here: a purchase only counts once Stripe or the store confirms it to the server.
import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { sendAnalyticsEvent } from '@/lib/cookieConsent';
import { CHECKOUT_ENABLED, COMING_SOON_LABEL } from '@/lib/checkoutFlags';
import { OWNER_PRO_PRICES } from '@/lib/proPricing';
import { FOUNDING_MIN_MONTHS, PRICES, TERM_MONTHS, foundingWindowOpen, packageCents, placeKind, type PlacePackage, type TermMonths } from '@/lib/paidPricing';
import { openCheckout, sellsWebPackages } from '@/lib/native';
import { optimizedImage } from '@/lib/imageUrl';
import { useOwnerProCheckout } from '@/hooks/useOwnerProCheckout';
import { useProPrices } from '@/hooks/useProPrices';
import { ProStoreTerms } from '@/components/owner/ProStoreTerms';
import { B, Box, Photo, TabsBar, To } from '@/components/eigenaar/ui';
import { AANBOD, PAID, START_CENTS, geld, type Key } from './aanbod';
import { Field, Founding, PaidLabel, Price } from './parts';

export type PkgRestaurant = { id: string; slug: string; name: string; address: string | null; images: string[] | null; city: string | null };

type PageStatus = { open_bids: number; highest_bid_cents: number | null; next_auction: string; list_price_cents: number;
  my_bid: { status: 'open' | 'won'; amount_cents: number; clearing_cents: number | null } | null };

const PLACE: Partial<Record<Key, PlacePackage>> = { uit: 'uitgelicht', top: 'topplek', groei: 'groei', dominant: 'dominant' };
/** Products whose existing checkout needs a choice made in the dashboard (week, edition, event, tag, dish or collection). */
const IN_DASHBOARD: Partial<Record<Key, [string, string]>> = {
  stad: ['/eigenaar/aanbod', 'de week'],
  nieuws: ['/eigenaar/aanbod', 'de editie'],
  vraag: ['/eigenaar/aanbod', 'het gerecht en je bod'],
  tags: ['/eigenaar/aanbod', 'de tag'],
  event: ['/eigenaar/kalender', 'het evenement'],
  collectie: ['/eigenaar/collecties', 'de collectie'],
};
const TERM_LABEL: Record<string, string> = { 1: '1 maand', 3: '3 maanden', 6: '6 maanden', 12: '12 maanden', year: 'Jaar vooruit' };
const PRO_FEATURES = [
  'Meer inzicht in zoekopdrachten en je buurt',
  'AI-antwoorden en eigen sjablonen',
  'Vijf gerechten onder Bekend om',
  'Profiel in vijf talen en teambeheer',
  'Onbeperkt simuleren en privéfeedback via QR',
];

function useLoginPath() {
  const loc = useLocation();
  return '/login?redirect=' + encodeURIComponent(loc.pathname + loc.search);
}

export function Checkout({ k, restaurant, back }: { k: Key; restaurant: PkgRestaurant | null | undefined; back: () => void }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const login = useLoginPath();
  if (k === 'pro') return <ProScreen back={back} />;
  const [l, t] = AANBOD[k];
  return (
    <div className="narrow medium stack">
      <To onClick={back}>Terug naar Pakketten</To>
      <Box>
        <div className="pad stack">
          {restaurant && (
            <>
              <Photo src={restaurant.images?.[0] ? optimizedImage(restaurant.images[0], { width: 160 }) : null} name={restaurant.name}
                line={[restaurant.address, restaurant.city].filter(Boolean).join(' · ')} />
              <hr />
            </>
          )}
          <div className="split">
            <h1>{l}</h1>
            {PAID.includes(k) && <PaidLabel />}
          </div>
          <p>{t}</p>
          {!user || !restaurant ? (
            <>
              <p>{user ? 'We weten nog niet om welk restaurant het gaat. Claim eerst je restaurant.' : 'Log in met je eigenaarsaccount om verder te gaan.'}</p>
              {!user && <B kind="primary" onClick={() => navigate(login)}>Inloggen<ArrowRight /></B>}
              <B onClick={() => navigate('/claim')}>Restaurant claimen</B>
            </>
          ) : PLACE[k] ? (
            <PlaceForm pkg={PLACE[k]!} restaurant={restaurant} />
          ) : k === 'menu' ? (
            <MenuForm restaurant={restaurant} />
          ) : (
            <DashboardStep k={k} restaurant={restaurant} />
          )}
        </div>
      </Box>
    </div>
  );
}

/** Starts the existing package checkout; Stripe opens on success, errors stay on the form. */
function useStartCheckout(restaurantId: string) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const start = async (option: string, page?: string, months?: number) => {
    sendAnalyticsEvent('click_package', { package: option });
    setBusy(true);
    setErr(null);
    try {
      const { data, error } = await supabase.functions.invoke('create-package-checkout', {
        body: { option, restaurant_id: restaurantId, page_slug: page, ...(page ? { months } : {}) },
      });
      const serverMsg = error instanceof FunctionsHttpError
        ? await error.context.json().then((b: { error?: string }) => b?.error).catch(() => null) : null;
      const message: string | undefined = data?.error ?? serverMsg ?? undefined;
      if (message || error || !data?.url) throw new Error(message || 'Geen checkout ontvangen');
      await openCheckout(data.url);
    } catch (e) {
      setErr('Afrekenen lukte niet. ' + (e instanceof Error ? e.message : ''));
      setBusy(false);
    }
  };
  return { busy, err, setErr, start };
}

function Agree({ agreed, set, label, disabled }: { agreed: boolean; set: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <>
      <label className="check">
        <input type="checkbox" checked={agreed} onChange={e => set(e.target.checked)} required />
        Ik heb de pagina en de kosten gecontroleerd.
      </label>
      <B kind="primary" type="submit" disabled={!agreed || disabled}>
        {label}
        <ArrowRight />
      </B>
    </>
  );
}

function PlaceForm({ pkg, restaurant }: { pkg: PlacePackage; restaurant: PkgRestaurant }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const kind = placeKind(pkg);
  const { data: pages, isPending } = useQuery({
    queryKey: ['packages-pages', restaurant.slug],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('uitgelicht_page_offers', { p_slug: restaurant.slug });
      if (error) throw error;
      return data ?? [];
    },
  });
  const [chosen, setChosen] = useState(params.get('page') ?? '');
  const [term, setTerm] = useState<TermMonths | 'year'>(FOUNDING_MIN_MONTHS);
  const [agreed, agree] = useState(false);
  const [bidEuro, setBidEuro] = useState('');
  const { busy, err, setErr, start } = useStartCheckout(restaurant.id);

  const sel = pages?.find(p => p.page_slug === chosen) ?? pages?.[0];
  const pageSlug = sel?.page_slug ?? '';
  const left = sel ? (kind === 'topplek' ? sel.topplek_left : sel.places_left) : null;
  // Founding Partner prices (Uitgelicht and Groei) apply until the window closes, and only with a term of
  // at least 6 months; a shorter term pays the normal price of the page. Topplek is always priced by demand.
  const termable = foundingWindowOpen() && (pkg === 'uitgelicht' || pkg === 'groei');
  const termMonths = term === 'year' ? 12 : term;
  const founding = termable && termMonths >= FOUNDING_MIN_MONTHS;
  const yearly = pkg === 'uitgelicht' && founding && term === 'year';

  const { data: status, refetch } = useQuery({
    queryKey: ['place-status', kind, pageSlug, restaurant.id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc(kind === 'topplek' ? 'topplek_page_status' : 'uitgelicht_page_status', { p_page_slug: pageSlug, p_restaurant: restaurant.id });
      if (error) throw error;
      return data as unknown as PageStatus;
    },
    enabled: Boolean(pageSlug && user && !founding),
    retry: false,
  });
  const won = status?.my_bid?.status === 'won';
  const othersWaiting = (status?.open_bids ?? 0) - (status?.my_bid?.status === 'open' ? 1 : 0) > 0;
  const mustBid = !founding && !won && (left === 0 || othersWaiting);
  const surcharge = pkg === 'groei' ? PRICES.groei.surcharge : pkg === 'dominant' ? PRICES.dominant.surcharge : 0;
  const monthCents = sel ? (won && status?.my_bid?.clearing_cents ? status.my_bid.clearing_cents + surcharge : packageCents(pkg, sel, founding)) : null;
  const reset = () => { agree(false); setErr(null); };

  if (isPending) return <p>Pagina’s laden…</p>;
  if (!pages?.length) {
    return (
      <>
        <p>{restaurant.name} staat nog niet op een pagina met betaalde plekken. Die zijn er vanaf 10 restaurants, voor gerechten waar gasten een restaurant voor kiezen. Voeg je gerechten toe onder Menu, of mail info@dishloopr.com.</p>
        <To onClick={() => navigate('/eigenaar/pagina')}>Menu toevoegen</To>
      </>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!agreed) return setErr('Controleer eerst de pagina en de kosten.');
    if (!mustBid) return start(pkg === 'uitgelicht' ? (yearly ? 'founding_year' : 'founding_month') : `${pkg}_month`, pageSlug, termable ? termMonths : 1);
    const cents = Math.round(Number(bidEuro.replace(',', '.')) * 100);
    if (!Number.isFinite(cents) || cents < (status?.list_price_cents ?? 1)) return setErr('Vul ten minste het minimumbod in.');
    const { error } = await supabase.rpc(kind === 'topplek' ? 'place_topplek_bid' : 'place_uitgelicht_bid', { p_page_slug: pageSlug, p_restaurant: restaurant.id, p_amount_cents: cents });
    if (error) return setErr(error.message);
    sendAnalyticsEvent('click_package', { package: `${pkg}_bid` });
    toast.success('Bod geplaatst. Komt er een plek vrij of wint je bod bij de veiling, dan krijg je bericht.');
    setBidEuro('');
    reset();
    refetch();
  };

  const city = restaurant.city ? ' in ' + restaurant.city : '';
  return (
    <>
      <Field label="Pagina">
        <select value={pageSlug} onChange={e => { setChosen(e.target.value); reset(); }}>
          {pages.map(p => {
            const full = (kind === 'topplek' ? p.topplek_left : p.places_left) === 0;
            return <option key={p.page_slug} value={p.page_slug} disabled={founding && full}>{p.dish_name}{city}{full ? ' · vol' : ''}</option>;
          })}
        </select>
      </Field>
      <form className="stack" onSubmit={submit}>
        {mustBid ? (
          <>
            <div className="bidnote">
              <b>{left === 0 ? 'Vol · Minimumbod' : 'Minimumbod'}</b>
              <Price value={status ? geld(status.list_price_cents) : null} unit="per maand" />
            </div>
            {status?.my_bid?.status === 'open' && <p>Je staat op de wachtlijst met {geld(status.my_bid.amount_cents)} per maand excl. btw. Pas je bod aan of wacht op de veiling.</p>}
            <Field label="Je bod in euro’s per maand · excl. btw">
              <input name="bod" type="number" inputMode="decimal" step=".01" min={status ? status.list_price_cents / 100 : undefined}
                value={bidEuro} onChange={e => { setBidEuro(e.target.value); reset(); }} required />
            </Field>
            <p>
              Een bod garandeert geen plek. Elk kwartaal is er een veiling: de hoogste bieders krijgen de plek en betalen allemaal het hoogste bod dat net niet won, minimaal de lijstprijs.
              {status?.next_auction && ` Volgende veiling: ${new Date(status.next_auction).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' })}.`}
              {surcharge > 0 && ` Bij ${AANBOD[pkg === 'groei' ? 'groei' : 'dominant'][0]} komt er ${geld(surcharge)} per maand bij voor wat er verder in zit.`}
            </p>
          </>
        ) : (
          <>
            {termable && (
              <Field label="Looptijd">
                <select value={String(term)} onChange={e => { setTerm(e.target.value === 'year' ? 'year' : (Number(e.target.value) as TermMonths)); reset(); }}>
                  {[...TERM_MONTHS, ...(pkg === 'uitgelicht' ? ['year' as const] : [])].map(a => <option key={a} value={a}>{TERM_LABEL[a]}</option>)}
                </select>
              </Field>
            )}
            {pkg === 'uitgelicht' && termable && <Founding />}
            <small>
              {!termable ? 'Per maand opzegbaar.'
                : term === 'year' ? 'Je betaalt het jaar vooruit. Daarna kun je per jaar opzeggen.'
                : (founding ? '' : `Korter dan ${FOUNDING_MIN_MONTHS} maanden: je betaalt de normale prijs van de pagina en wordt geen Founding Partner. `)
                  + (term === 1 ? 'Per maand opzegbaar.' : `Minimaal ${term} maanden. Daarna kun je per maand opzeggen.`)}
            </small>
            <div className="bidnote">
              <div>
                <b>{sel?.dish_name}{city}</b>
                <small>{termable ? TERM_LABEL[term] : '1 maand'}{founding ? ' · Founding Partner' : ''}{won ? ' · Je bod heeft gewonnen' : ''}</small>
              </div>
              <Price value={monthCents == null ? null : geld(yearly ? PRICES.uitgelicht.foundingYear : monthCents)} unit={yearly ? 'per jaar' : 'per maand'} />
            </div>
            <small>De definitieve kosten en voorwaarden zie je bij het afrekenen. Betalen verandert je gewone positie niet.</small>
          </>
        )}
        <Agree agreed={agreed} set={agree} disabled={busy || !CHECKOUT_ENABLED.packages || (founding && left === 0)}
          label={!CHECKOUT_ENABLED.packages ? COMING_SOON_LABEL : busy ? 'Even geduld…' : mustBid ? 'Bod plaatsen' : won ? 'Rond je gewonnen plek af' : 'Verder naar Stripe'} />
        {err && <p role="alert">{err}</p>}
      </form>
    </>
  );
}

function MenuForm({ restaurant }: { restaurant: PkgRestaurant }) {
  const [once, setOnce] = useState(false);
  const [agreed, agree] = useState(false);
  const { busy, err, setErr, start } = useStartCheckout(restaurant.id);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!agreed) return setErr('Controleer eerst de pagina en de kosten.');
    start(once ? 'menu_once' : 'menu_month');
  };
  return (
    <form className="stack" onSubmit={submit}>
      <Field label="Looptijd">
        <select value={once ? 'eenmalig' : '1'} onChange={e => { setOnce(e.target.value === 'eenmalig'); agree(false); }}>
          <option value="1">Maandelijks</option>
          <option value="eenmalig">Eenmalig</option>
        </select>
      </Field>
      <div className="bidnote">
        <div>
          <b>{restaurant.name}</b>
          <small>{once ? 'Eenmalig' : '1 maand'}</small>
        </div>
        <Price value={geld(once ? PRICES.menuOnce : PRICES.menuMonth)} unit={once ? 'eenmalig' : 'per maand'} />
      </div>
      <small>De definitieve kosten en voorwaarden zie je bij het afrekenen. Betalen verandert je gewone positie niet.</small>
      <Agree agreed={agreed} set={agree} disabled={busy || !CHECKOUT_ENABLED.packages}
        label={!CHECKOUT_ENABLED.packages ? COMING_SOON_LABEL : busy ? 'Even geduld…' : 'Verder naar Stripe'} />
      {err && <p role="alert">{err}</p>}
    </form>
  );
}

/** Products whose existing checkout runs in the dashboard, where the owner picks what to book. */
function DashboardStep({ k, restaurant }: { k: Key; restaurant: PkgRestaurant }) {
  const navigate = useNavigate();
  const [national, setNational] = useState(false);
  const [dest, what] = IN_DASHBOARD[k] ?? ['/eigenaar/aanbod', 'je keuze'];
  const cents = k === 'collectie' ? (national ? PRICES.collectie.national : PRICES.collectie.city) : START_CENTS[k];
  return (
    <div className="stack">
      {k === 'collectie' && (
        <Field label="Bereik">
          <select value={national ? 'land' : '1'} onChange={e => setNational(e.target.value === 'land')}>
            <option value="1">{restaurant.city ?? 'Je stad'}</option>
            <option value="land">Landelijk</option>
          </select>
        </Field>
      )}
      <div className="bidnote">
        <div>
          <b>{k === 'collectie' ? (national ? 'Nederland' : restaurant.city ?? restaurant.name) : restaurant.name}</b>
          <small>{AANBOD[k][2]}</small>
        </div>
        <Price value={cents == null ? null : (k === 'collectie' ? 'Vanaf ' : '') + geld(cents)} unit={k === 'collectie' && national ? 'per maand landelijk' : AANBOD[k][2]} />
      </div>
      {k === 'nieuws' && (
        <div className="split">
          <b>Minimum per plaatsing</b>
          <Price value={geld(PRICES.newsletterMin)} unit="per plaatsing" />
        </div>
      )}
      <small>Je kiest {what} in je dashboard. De definitieve kosten en voorwaarden zie je bij het afrekenen. Betalen verandert je gewone positie niet.</small>
      <B kind="primary" onClick={() => navigate(dest)}>Verder in je dashboard<ArrowRight /></B>
    </div>
  );
}

function ProScreen({ back }: { back: () => void }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const login = useLoginPath();
  const [year, setYear] = useState(false);
  const { startCheckout, loading } = useOwnerProCheckout();
  const store = useProPrices();
  const web = sellsWebPackages();
  const buy = () => (user ? startCheckout(year ? 'yearly' : 'monthly') : navigate(login));
  return (
    <div className="narrow stack">
      <To onClick={back}>Terug naar Pakketten</To>
      <Box>
        <div className="pad stack">
          <div className="split">
            <h1>Owner Pro</h1>
          </div>
          <div className="checks">
            {PRO_FEATURES.map(s => <div key={s}><CheckCircle2 />{s}</div>)}
          </div>
          <TabsBar list={[['1', 'Per maand'], ['jaar', 'Per jaar']]} value={year ? 'jaar' : '1'} set={v => setYear(v === 'jaar')} />
          {web ? (
            <>
              <Price value={geld((year ? OWNER_PRO_PRICES.yearly.amount : OWNER_PRO_PRICES.monthly.amount) * 100)} unit={year ? 'per jaar' : 'per maand'} />
              <B kind="primary" disabled={!CHECKOUT_ENABLED.pro || loading !== null} onClick={buy}>
                {!CHECKOUT_ENABLED.pro ? COMING_SOON_LABEL : loading ? 'Even geduld…' : user ? 'Verder naar Stripe' : 'Inloggen'}
                <ArrowRight />
              </B>
            </>
          ) : (
            <>
              <Price value={year ? store.yearly : store.monthly} note={store.vatNote} />
              <p>Je ziet de prijs inclusief btw in je appwinkel.</p>
              <B kind="primary" disabled={loading !== null} onClick={buy}>{loading ? 'Even geduld…' : user ? 'Koop in de app' : 'Inloggen'}</B>
              <ProStoreTerms />
            </>
          )}
        </div>
      </Box>
    </div>
  );
}
