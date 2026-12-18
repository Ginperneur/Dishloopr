import { Fragment, lazy, useRef, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Archive, ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, ChevronRight, Globe, ListFilter, Mail, Map as MapIcon, Send, SquarePen, Users,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useLaunchDate } from '@/hooks/useLaunchDate';
import { PRICES } from '@/lib/paidPricing';
import { ADMIN_DESTS, dest, groupOf } from './adminRoutes';
import { renderSection } from './adminSections';
import { QUEUE_SNAPSHOT_KEY, fetchQueueSnapshot } from './adminQueues';
import { FILTER_COUNTS_KEY, RestaurantsPage, fetchFilterCounts } from './RestaurantsPage';
import { RestaurantPage } from './RestaurantPage';
import { TodayPage, WebsiteDialog } from './TodayPage';
import { TODAY_EXTRAS_KEY, fetchExtras } from './todayData';
import {
  AdminDialog, B, Bars, Box, Drill, Fresh, Grid, Head, Metrics, Place, TabsBar, Tag, Tile, ToolFrame, fmt, meta, money, pair, useAdmin,
} from './ui';

const TestMailsCard = lazy(() => import('./TestMailsCard').then((m) => ({ default: m.TestMailsCard })));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

/** One kept-alive screen. A hidden screen keeps the id it last showed, so it never reacts to another page. */
export function AdminScreen({ screenKey, active, id, restaurant }: {
  screenKey: string; active: boolean; id: string; restaurant?: { id: string; tab: string };
}) {
  const last = useRef({ id, restaurant });
  if (active) last.current = { id, restaurant };
  const shown = last.current;

  if (screenKey === 'today') return <TodayPage id={shown.id} active={active} />;
  if (screenKey.startsWith('restaurant:')) return <RestaurantPage id={shown.restaurant!.id} tab={shown.restaurant!.tab} />;
  return <Screen id={screenKey} />;
}

function Screen({ id }: { id: string }) {
  const g = groupOf(id);
  if (id === 'restaurants') return <RestaurantsPage />;
  if (id === 'overzicht') return <OverviewPage />;
  if (id === 'kwaliteit') return <QualityPage />;
  if (['campagnes', 'post', 'historie', 'presale'].includes(id)) return <MessagesPage id={id} />;
  if (['package-orders', 'spotlight', 'archief'].includes(id)) return <RevenuePage id={id} />;
  if (id === 'catalogus') return <CatalogPage />;
  if (id === 'kpi') return <InsightsPage />;
  if (g === 'Systeem') return <SystemPage id={id} />;
  return <ToolPage id={id} />;
}

/** Where a page's back link leads: its group's overview page. */
const BACK: Record<string, string> = {
  Datakwaliteit: 'kwaliteit', Restaurants: 'restaurants', Berichten: 'campagnes', Catalogus: 'catalogus', Omzet: 'archief', Inzichten: 'kpi',
};

function ToolPage({ id }: { id: string }) {
  const api = useAdmin();
  const [quick, setQuick] = useState(false);
  const d = dest(id)!;
  const back = BACK[d.g];
  const label = back === 'kwaliteit' ? 'Datakwaliteit' : back === 'archief' ? 'Archief' : back === 'kpi' ? 'Alle inzichten' : d.g;
  return (
    <>
      {back && (
        <button type="button" className="link mb-4" onClick={() => api.go(back)}>
          <ArrowLeft size={15} />{label}
        </button>
      )}
      <Head title={d.name} sub={d.note}>
        {id === 'missing-website' && <B i={Globe} onClick={() => setQuick(true)}>Eén website aanvullen</B>}
      </Head>
      <ToolFrame>{renderSection(id, api)}</ToolFrame>
      {id === 'missing-website' && <WebsiteDialog open={quick} onOpenChange={setQuick} />}
    </>
  );
}

/* ----------------------------------------------------------- Datakwaliteit */

// Problem rows: a restaurant filter (counted by Restaurants), a server count, or no count yet.
const PROBLEMS: { id: string; label: string; filter?: string; group: number }[] = [
  { id: 'missing-website', label: 'Zonder website', filter: 'geen-website', group: 0 },
  { id: 'geocode', label: 'Zonder coördinaten', filter: 'geen-coords', group: 0 },
  { id: 'reservation-detect', label: 'Zonder reserveringslink', filter: 'geen-reservering', group: 0 },
  { id: 'photos', label: 'Zonder foto', group: 0 },
  { id: 'ai-classify', label: 'Zonder labels', group: 0 },
  { id: 'empty-dishes', label: 'Zonder gerechten', group: 1 },
  { id: 'menu-scraper', label: 'Menu ophalen mislukt', group: 1 },
  { id: 'manual-menu', label: 'Menu handmatig toevoegen', group: 1 },
  { id: 'link-health', label: 'Dode links', filter: 'dode-link', group: 2 },
  { id: 'broken-images', label: 'Kapotte foto’s', group: 2 },
  { id: 'seo-health', label: 'SEO-problemen', group: 2 },
  { id: 'audit', label: 'Afwijkende gegevens', group: 2 },
  { id: 'duplicates', label: 'Mogelijke dubbelen', group: 2 },
];
const GROUPS = ['Aanvullen', 'Menu', 'Controleren'];

async function fetchProblemCounts() {
  const head = () => supabase.from('restaurants').select('id', { count: 'exact', head: true });
  // No count for Zonder gerechten: its list (active, no approved dish) is computed in the page itself;
  // the menu-hidden count lives on Vandaag › Menu ontbreekt.
  const [photos, labels, failed] = await Promise.all([
    head().or('images.is.null,images.eq.{}'),
    head().or('cuisines.is.null,cuisines.eq.{}'),
    db.from('scrape_queue').select('id', { count: 'exact', head: true }).eq('status', 'failed'),
  ]);
  return {
    photos: photos.error ? null : photos.count ?? 0,
    'ai-classify': labels.error ? null : labels.count ?? 0,
    'menu-scraper': failed.error ? null : failed.count ?? 0,
  } as Record<string, number | null>;
}

/** Menu fetch jobs of the last 7 days, by status: the one task source the database keeps. */
async function fetchTasks() {
  const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const { data, error } = await db.from('scrape_queue').select('status').gte('created_at', since).limit(5000);
  if (error) throw error;
  const by: Record<string, number> = {};
  for (const r of data as { status: string }[]) by[r.status] = (by[r.status] ?? 0) + 1;
  return by;
}

function QualityPage() {
  const { go } = useAdmin();
  const filters = useQuery({ queryKey: FILTER_COUNTS_KEY, staleTime: 5 * 60_000, queryFn: fetchFilterCounts });
  const counts = useQuery({ queryKey: ['admin-problem-counts'], staleTime: 5 * 60_000, queryFn: fetchProblemCounts });
  const tasks = useQuery({ queryKey: ['admin-quality-tasks'], refetchInterval: 30_000, queryFn: fetchTasks });

  const count = (p: (typeof PROBLEMS)[number]): number | null | undefined =>
    p.filter ? filters.data?.[p.filter] : counts.data ? counts.data[p.id] ?? null : undefined;
  const t = tasks.data ?? {};
  const total = Object.values(t).reduce((s, n) => s + n, 0);
  const finished = (t.done ?? 0) + (t.completed ?? 0) + (t.failed ?? 0);
  const pct = total ? Math.round((100 * finished) / total) : 0;

  return (
    <>
      <Head title="Datakwaliteit" sub="Bekijk welke gegevens ontbreken en start een taak.">
        <B i={ListFilter} onClick={() => go('completeness')}>Volledigheid per restaurant</B>
      </Head>
      <div className="stack gap4">
        <Box title="Taken" extra={<Fresh />}>
          {tasks.isError ? <div className="item" role="alert">Taken laden mislukt.</div>
            : !tasks.data ? <div className="item muted">Gegevens laden…</div>
            : !total ? <div className="item muted">Geen taken in de afgelopen 7 dagen.</div> : (
              <div className="progressline">
                <span>{dest('menu-scraper')!.name}</span>
                <progress max={100} value={pct} aria-label={dest('menu-scraper')!.name} />
                <b>{pct}%</b>
                {finished === total ? <Tag t="green">Klaar</Tag> : <Tag t="blue">Bezig</Tag>}
                <small className="muted">{fmt(finished)} van {fmt(total)} verwerkt{t.failed ? ' · ' + fmt(t.failed) + ' mislukt' : ''}</small>
              </div>
            )}
        </Box>
        <Box title={<>Problemen <Fresh /></>} extra={<div className="muted flex items-center gap-2">Verschil met vorige week <Fresh /></div>}>
          <div className="quality qhead"><span>Probleem</span><span>Restaurants</span><span>7 dagen</span><span>Actie</span></div>
          {PROBLEMS.map((p, i) => {
            const n = count(p);
            return (
              <Fragment key={p.id}>
                {(i === 0 || PROBLEMS[i - 1].group !== p.group) && <div className="groupstrip">{GROUPS[p.group]}</div>}
                <div className="quality">
                  <b>{p.label}</b>
                  <span>
                    {n === undefined ? <span className="muted">…</span>
                      : n === null ? <span className="muted">Niet geteld</span>
                      : p.filter ? <button type="button" className="link" onClick={() => go('restaurants', '?f=' + p.filter)}>{fmt(n)}<ChevronRight size={14} /></button>
                      : fmt(n)}
                  </span>
                  <span className="muted" title="Nog geen vergelijking beschikbaar: de historie per week wordt nog niet bewaard.">Nog geen vergelijking</span>
                  <B disabled={n === 0} onClick={() => go(p.id)}>Oplossen <ArrowRight /></B>
                </div>
              </Fragment>
            );
          })}
        </Box>
      </div>
    </>
  );
}

/* --------------------------------------------------------------- Berichten */

const CAMPAIGNS = ['outreach', 'restaurant-mail', 'newsletter', 'upgrade-reviews', 'reservation-outreach'];

function MessagesPage({ id }: { id: string }) {
  const api = useAdmin();
  const { data: snapshot } = useQuery({ queryKey: QUEUE_SNAPSHOT_KEY, queryFn: fetchQueueSnapshot, refetchInterval: 60_000 });
  return (
    <>
      <Head title="Berichten">
        <B i={Send} onClick={() => api.go('notifications')}>Verzendwachtrij</B>
        <B i={SquarePen} kind="primary" onClick={() => api.go('restaurant-mail')}>Vrije mail</B>
      </Head>
      <TabsBar
        list={[['campagnes', 'Campagnes'], ['post', 'Postvak (' + (snapshot?.outreachReplies.count ?? 0) + ')'], ['historie', 'Mailgeschiedenis'], ['presale', 'Voorverkoop']]}
        value={id}
        set={(k) => api.go(k)}
      />
      <div className="mt-4">
        {id === 'post' ? <ToolFrame>{renderSection('outreach', api)}</ToolFrame>
          : id === 'presale' ? <ToolFrame>{renderSection('presale', api)}</ToolFrame>
          : id === 'historie' ? <MailHistory />
          : (
            <CampaignsBox />
          )}
      </div>
    </>
  );
}

/** Audience per campaign tool, as each tool defines it. */
const AUDIENCE: Record<string, string> = {
  outreach: 'Eigenaren', 'restaurant-mail': 'Selectie', newsletter: 'Abonnees', 'upgrade-reviews': 'Geclaimd', 'reservation-outreach': 'Zonder reserveringslink',
};

/** Sent counts come only from tools that keep a send history; the others send through a server function without one. */
async function fetchCampaignStats() {
  const [outreach, last, editions] = await Promise.all([
    db.from('outreach_messages').select('id', { count: 'exact', head: true }).eq('status', 'sent'),
    db.from('outreach_messages').select('subject, sent_at').eq('status', 'sent').order('sent_at', { ascending: false }).limit(1),
    db.from('newsletter_editions').select('title, sent_at, recipient_count').not('sent_at', 'is', null).order('sent_at', { ascending: false }).limit(50),
  ]);
  const ed = (editions.data ?? []) as { title: string; sent_at: string; recipient_count: number | null }[];
  return {
    outreach: outreach.error ? null : { sent: outreach.count ?? 0, last: last.data?.[0]?.sent_at ?? null, subject: last.data?.[0]?.subject ?? null },
    newsletter: editions.error ? null : { sent: ed.reduce((n, e) => n + (e.recipient_count ?? 0), 0), last: ed[0]?.sent_at ?? null, subject: ed[0]?.title ?? null },
  } as Record<string, { sent: number; last: string | null; subject: string | null } | null>;
}

function CampaignsBox() {
  const { go } = useAdmin();
  const { data } = useQuery({ queryKey: ['admin-campaign-stats'], queryFn: fetchCampaignStats });
  const notCounted = <span className="muted">Niet geteld</span>;
  return (
    <Box title="Campagnes" extra={<Fresh />}>
      <Grid columns={['Campagne', 'Doelgroep', 'Verzonden', 'Laatste mail', '']} rows={CAMPAIGNS.map((k) => {
        const st = data?.[k];
        const known = k in (data ?? {});
        return [
          pair(dest(k)!.name, st?.subject ?? dest(k)!.note),
          AUDIENCE[k],
          !data ? '…' : known && st ? fmt(st.sent) : notCounted,
          !data ? '…' : !(known && st) ? notCounted : st.last ? new Date(st.last).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' }) : <span className="muted">Nog niet verzonden</span>,
          <B onClick={() => go(k)}>Openen <ChevronRight /></B>,
        ];
      })} />
      <div className="foot"><Drill to="post">Antwoorden bekijken</Drill></div>
    </Box>
  );
}

/** Sent and received outreach mail, newest first, across all restaurants. */
function MailHistory() {
  const { openRestaurant } = useAdmin();
  const { data, isError } = useQuery({
    queryKey: ['admin-mail-history'],
    queryFn: async () => {
      const [sent, got] = await Promise.all([
        db.from('outreach_messages').select('id, restaurant_id, subject, status, to_email, sent_at, created_at, restaurants(name)').order('created_at', { ascending: false }).limit(50),
        db.from('outreach_replies').select('id, restaurant_id, subject, from_email, received_at, restaurants(name)').order('received_at', { ascending: false }).limit(50),
      ]);
      if (sent.error) throw sent.error;
      return [
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ...(sent.data as any[]).map((m) => ({ id: m.id, r: m.restaurant_id, name: m.restaurants?.name, subject: m.subject, kind: m.status === 'sent' ? 'Verzonden' : m.status, who: m.to_email, at: m.sent_at ?? m.created_at })),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ...((got.data ?? []) as any[]).map((m) => ({ id: m.id, r: m.restaurant_id, name: m.restaurants?.name, subject: m.subject ?? '(geen onderwerp)', kind: 'Ontvangen', who: m.from_email, at: m.received_at })),
      ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 60);
    },
  });
  return (
    <Box title="Mailgeschiedenis" extra={<Fresh />}>
      {isError ? <div className="item" role="alert">Laden mislukt.</div> : !data ? <div className="item muted">Gegevens laden…</div> : data.length === 0 ? <div className="item muted">Nog geen mails.</div> : (
        <Grid columns={['Restaurant', 'Onderwerp', 'Soort', 'Datum']} rows={data.map((m) => [
          m.r ? <button type="button" className="link" onClick={() => openRestaurant(m.r)}>{m.name ?? 'Restaurant'}</button> : <span className="muted">Niet gekoppeld</span>,
          m.subject, m.kind + ' · ' + m.who, new Date(m.at).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' }),
        ])} />
      )}
    </Box>
  );
}

/* ------------------------------------------------------------------- Omzet */

function RevenuePage({ id }: { id: string }) {
  const api = useAdmin();
  const month = new Date().toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' });
  return (
    <>
      <Head title="Omzet" sub={month[0].toUpperCase() + month.slice(1)} />
      <TabsBar list={[['package-orders', 'Bestellingen'], ['spotlight', 'Plekken en tarieven'], ['archief', 'Archief']]} value={id} set={(k) => api.go(k)} />
      <div className="stack gap4 mt-4">
        {id === 'package-orders' ? (
          <>
            <RevenueMetrics />
            <OrdersBox />
          </>
        ) : id === 'spotlight' ? (
          <>
            <Box title="Tarieven" extra={<Tag>Vanafprijzen excl. btw</Tag>}>
              <Grid columns={['Product', 'Tarief']} rows={[
                ['Uitgelicht', 'vanaf ' + money(PRICES.uitgelicht.from) + ' per maand'],
                ['Topplek', 'vanaf ' + money(PRICES.topplek.from) + ' per maand'],
                ['Bundel Groei', 'Uitgelicht + ' + money(PRICES.groei.surcharge) + ' per maand'],
                ['Bundel Dominant', 'Topplek + ' + money(PRICES.dominant.surcharge) + ' per maand'],
                ['Collectieplek', money(PRICES.collectie.city) + ' per stad, ' + money(PRICES.collectie.national) + ' landelijk'],
                ['Stadsspotlight', money(PRICES.spotlightWeek) + ' per week'],
                ['Nieuwsbrief', money(PRICES.newsletterPer1000) + ' per 1.000 lezers'],
              ]} />
              <div className="foot">Plekken verkopen eigenaren zelf per pagina. Topplek beheer je per restaurant. <Drill to="restaurants">Restaurants</Drill></div>
            </Box>
            <Box title={dest('spotlight')!.name}><ToolFrame>{renderSection('spotlight', api)}</ToolFrame></Box>
          </>
        ) : (
          <Box title="Archief">
            <Tile i={Archive} title="Oude producten" desc={dest('revenue')!.note} onClick={() => api.go('revenue')} />
          </Box>
        )}
      </div>
    </>
  );
}

const PRODUCT: Record<string, string> = { founding_partner: 'Uitgelicht', menu_service: 'Menuservice', topplek: 'Topplek', groei: 'Groei', dominant: 'Dominant', collectieplek: 'Collectieplek' };

/** Order rows from package_orders. Handling, cancelling and revenue per product stay in the full manager (Menuservice). */
function orderStatus(o: { package: string; status: string; fulfillment_status: string }): ReactNode {
  if (o.package === 'menu_service' && o.fulfillment_status === 'todo' && o.status === 'active') return <Tag t="amber">Te leveren</Tag>;
  // The statuses allowed by package_orders_status_check.
  const map: Record<string, [string, string]> = {
    active: ['green', 'Actief'], trialing: ['blue', 'Proefperiode'], past_due: ['amber', 'Betaling achterstallig'], cancelled: ['grey', 'Geannuleerd'],
  };
  const [t, label] = map[o.status] ?? ['grey', o.status];
  return <Tag t={t}>{label}</Tag>;
}

function OrdersBox() {
  const { go } = useAdmin();
  const { data, isError, refetch } = useQuery({
    queryKey: ['admin-orders-list'],
    queryFn: async () => {
      const { data, error } = await db.from('package_orders')
        .select('id, restaurant_id, package, plan, status, fulfillment_status, amount_cents, created_at, restaurants(name, images, cities:city_id (name))')
        .order('created_at', { ascending: false }).limit(50);
      if (error) throw error;
      return data as { id: string; restaurant_id: string; package: string; plan: string; status: string; fulfillment_status: string; amount_cents: number; created_at: string;
        restaurants: { name: string; images: string[] | null; cities: { name: string } | null } | null }[];
    },
  });
  return (
    <Box title="Bestellingen" extra={<button type="button" className="link" onClick={() => go('service')}>Menuservice behandelen <ArrowRight size={15} /></button>}>
      {isError ? <div className="blank" role="alert">Bestellingen laden mislukt. <button type="button" className="link" onClick={() => refetch()}>Opnieuw proberen</button></div>
        : !data ? <div className="item muted">Gegevens laden…</div>
        : !data.length ? <div className="item muted">Nog geen bestellingen.</div>
        : (
          <Grid columns={['Restaurant', 'Product', 'Bedrag', 'Datum', 'Status']} rows={data.map((o) => [
            <Place id={o.restaurant_id} name={o.restaurants?.name ?? 'Restaurant'} sub={o.restaurants?.cities?.name} pic={o.restaurants?.images?.[0]} />,
            PRODUCT[o.package] ?? o.package,
            money(o.amount_cents),
            new Date(o.created_at).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' }),
            orderStatus(o),
          ])} />
        )}
    </Box>
  );
}

/** Order value is what was ordered, not what was received: Stripe holds the received amounts. */
function RevenueMetrics() {
  const { data: snapshot } = useQuery({ queryKey: QUEUE_SNAPSHOT_KEY, queryFn: fetchQueueSnapshot });
  const { data: extras } = useQuery({ queryKey: TODAY_EXTRAS_KEY, queryFn: fetchExtras });
  const { data: orders } = useQuery({
    queryKey: ['admin-order-total'],
    queryFn: async () => {
      const start = new Date(); start.setDate(1); start.setHours(0, 0, 0, 0);
      const { data, error } = await db.from('package_orders').select('amount_cents').gte('created_at', start.toISOString());
      if (error) return null;
      return { n: data.length, cents: (data as { amount_cents: number | null }[]).reduce((s, o) => s + (o.amount_cents ?? 0), 0) };
    },
  });
  return (
    <Metrics items={[
      [<>Bestelwaarde <Fresh /></>, orders ? money(orders.cents) : orders === null ? 'Niet beschikbaar' : '…', 'besteld, niet ontvangen'],
      ['Bestellingen', orders ? fmt(orders.n) : '…', 'deze maand'],
      ['Menuservice', snapshot ? fmt(snapshot.menuService.count) : '…', 'te leveren'],
      ['Owner Pro', extras ? fmt(extras.ownerPro) : '…', 'actief'],
    ]} />
  );
}

/* --------------------------------------------------------------- Inzichten */

type InsightData = {
  searches: number; zero: number; top: [string, number][]; perDay: [string, number][];
  claims: number; cities: number | null; signups: number;
};

/** Last 7 days from the same sources the detail pages use: search_log_report, search_logs, both claim tables, profiles. */
async function fetchInsights(): Promise<InsightData> {
  const since = new Date(); since.setHours(0, 0, 0, 0); since.setDate(since.getDate() - 6);
  const iso = since.toISOString();
  const [report, logs, claimsNew, claimsOld, signups, counts] = await Promise.all([
    db.rpc('search_log_report', { p_days: 7, p_only_zero: false }),
    // ponytail: one capped read; switch to a per-day RPC if a week ever exceeds 20.000 searches.
    db.from('search_logs').select('created_at').gte('created_at', iso).limit(20_000),
    supabase.from('restaurant_claims').select('id', { count: 'exact', head: true }).gte('created_at', iso),
    supabase.from('claim_requests').select('id', { count: 'exact', head: true }).gte('created_at', iso),
    supabase.from('profiles').select('id', { count: 'exact', head: true }).gte('created_at', iso),
    fetchFilterCounts().catch(() => null),
  ]);
  if (report.error) throw report.error;
  const rows = (report.data ?? []) as { zoekterm: string; zoekopdrachten: number; zonder_resultaat: number }[];
  const days = new Map<string, number>();
  for (let i = 0; i < 7; i++) { const d = new Date(since); d.setDate(since.getDate() + i); days.set(d.toDateString(), 0); }
  for (const r of (logs.data ?? []) as { created_at: string }[]) {
    const k = new Date(r.created_at).toDateString();
    if (days.has(k)) days.set(k, days.get(k)! + 1);
  }
  return {
    searches: rows.reduce((n, r) => n + r.zoekopdrachten, 0),
    zero: rows.reduce((n, r) => n + r.zonder_resultaat, 0),
    top: [...rows].sort((a, b) => b.zoekopdrachten - a.zoekopdrachten).slice(0, 5).map((r) => [r.zoekterm, r.zoekopdrachten]),
    perDay: [...days].map(([k, n]) => [String(new Date(k).getDate()), n]),
    claims: (claimsNew.count ?? 0) + (claimsOld.count ?? 0),
    cities: counts ? counts.cities ?? null : null,
    signups: signups.count ?? 0,
  };
}

function InsightsPage() {
  const api = useAdmin();
  const [kpi, setKpi] = useState(false);
  const { data: x, isError, refetch } = useQuery({ queryKey: ['admin-insights'], queryFn: fetchInsights });
  const start = new Date(); start.setDate(start.getDate() - 6);
  const range = start.getDate() + ' t/m ' + new Date().toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' });
  const v = (n: number | null | undefined) => (x ? (n == null ? 'Niet geteld' : fmt(n)) : '…');
  const cards: [string, string, ReactNode, string][] = [
    ['kpi', 'Kerncijfers', v(x?.searches), 'zoekopdrachten'],
    ['search-analytics', 'Zoekopdrachten', v(x?.zero), 'zonder resultaat'],
    ['claim-analytics', 'Claimverloop', v(x?.claims), 'aanvragen'],
    ['geographic', 'Dekking per stad', v(x?.cities), 'steden'],
  ];
  const max = Math.max(1, ...(x?.perDay ?? []).map((d) => d[1]));
  return (
    <>
      <Head title="Inzichten" sub={'Laatste 7 dagen · ' + range} />
      {isError && <div className="blank" role="alert">Cijfers laden mislukt. <button type="button" className="link" onClick={() => refetch()}>Opnieuw proberen</button></div>}
      <div className="stack gap4">
        <div className="cards">
          {cards.map(([k, l, n, sub]) => (
            <button key={k} type="button" className="box measure" onClick={() => (k === 'kpi' ? setKpi(true) : api.go(k))}>
              <span>{l} <ArrowUpRight size={16} /></span>
              <strong>{n}</strong>
              <small>{sub}</small>
            </button>
          ))}
        </div>
        <div className="duo">
          <Box title="Populaire zoekopdrachten" extra={<Drill to="search-analytics">Details</Drill>}>
            {!x ? <div className="item muted">Gegevens laden…</div> : x.top.length ? <Bars data={x.top} /> : <div className="item muted">Nog geen zoekopdrachten deze week.</div>}
          </Box>
          <Box title="Zoekopdrachten per dag" extra={<Fresh />}>
            <div className="chart">
              {(x?.perDay ?? []).map(([d, n]) => (
                <div key={d}>
                  <b>{n}</b>
                  <i style={{ height: Math.round((n / max) * 124) }} />
                  <small>{d}</small>
                </div>
              ))}
            </div>
          </Box>
        </div>
        <Box title="Gebruikers en eigenaren">
          {ADMIN_DESTS.filter((d) => d.g === 'Inzichten' && !['kpi', 'search-analytics', 'claim-analytics', 'geographic'].includes(d.id)).map((d) => (
            <Tile key={d.id} i={Users} title={d.name} desc={d.id === 'users' && x ? fmt(x.signups) + ' registraties' : d.note} onClick={() => api.go(d.id)} />
          ))}
        </Box>
      </div>
      <AdminDialog open={kpi} onOpenChange={setKpi} title="Kerncijfers" type="tools">
        <ToolFrame>{renderSection('kpi', api)}</ToolFrame>
      </AdminDialog>
    </>
  );
}

/* --------------------------------------------------------------- Catalogus */

const PLACES = ['chains', 'cities', 'restaurant-dishes'];

function CatalogPage() {
  const { go } = useAdmin();
  const items = ADMIN_DESTS.filter((d) => d.g === 'Catalogus' && d.id !== 'catalogus');
  return (
    <>
      <Head title="Catalogus" />
      <div className="duo">
        <Box title="Restaurants en locaties">
          {items.filter((d) => PLACES.includes(d.id)).map((d) => <Tile key={d.id} i={MapIcon} title={d.name} desc={d.note} onClick={() => go(d.id)} />)}
        </Box>
        <Box title="Gerechten en pagina’s">
          {items.filter((d) => !PLACES.includes(d.id)).map((d) => <Tile key={d.id} i={BookOpen} title={d.name} desc={d.note} onClick={() => go(d.id)} />)}
        </Box>
      </div>
    </>
  );
}

/* ----------------------------------------------------------------- Systeem */

function SystemPage({ id }: { id: string }) {
  const api = useAdmin();
  const d = dest(id)!;
  const items = ADMIN_DESTS.filter((x) => x.g === 'Systeem');
  return (
    <>
      <Head title={d.name} sub={d.note} />
      <div className="stack gap4">
        <TabsBar list={items.map((x) => [x.id, x.name])} value={id} set={(k) => api.go(k)} />
        <ToolFrame>{renderSection(id, api)}</ToolFrame>
      </div>
    </>
  );
}

/* --------------------------------------------------------------- Overzicht */

function OverviewPage() {
  const { go } = useAdmin();
  const launch = useLaunchDate();
  const [mail, setMail] = useState(false);
  const { data: snapshot } = useQuery({ queryKey: QUEUE_SNAPSHOT_KEY, queryFn: fetchQueueSnapshot });
  const { data: x, isError } = useQuery({ queryKey: TODAY_EXTRAS_KEY, queryFn: fetchExtras });
  const days = Math.floor((Date.now() - new Date(`${launch.iso}T00:00:00`).getTime()) / 86_400_000) + 1;
  const n = (v: number | undefined): ReactNode => (v === undefined ? '…' : fmt(v));
  const drillN = (v: number | undefined, one: string, many: string, to: string) =>
    v === undefined ? '…' : <Drill to={to}>{fmt(v) + ' ' + (v === 1 ? one : many)}</Drill>;
  return (
    <>
      <Head title="Overzicht" sub={days > 0 ? `Live sinds ${launch.label} · dag ${days}` : `Soft launch op ${launch.label} · nog ${1 - days} dagen`}>
        <B i={ArrowLeft} onClick={() => go('today')}>Werklijst</B>
      </Head>
      {isError && <div className="blank" role="alert">Cijfers laden mislukt.</div>}
      <div className="stack gap4">
        <Metrics items={[
          ['Geclaimd', n(x?.claimedRestaurants)],
          ['Uitgelicht', n(x?.uitgelicht), 'actief of op proef'],
          ['Owner Pro', n(x?.ownerPro), 'actief'],
          ['Menuservice', n(snapshot?.menuService.count), 'te leveren'],
        ]} />
        <div className="duo">
          <Box title="Laatste 7 dagen">
            <div className="item stack">
              {meta('Claims', n(x?.week.claims))}
              {meta('Nieuwe gebruikers', n(x?.week.users))}
              {meta('Reviews', n(x?.week.reviews))}
              {meta('Antwoorden op campagnes', n(x?.week.replies))}
            </div>
          </Box>
          <Box title="Systeemstatus">
            <div className="item stack">
              {meta('Fouten in 24 uur', drillN(x?.errors24h, 'fout', 'fouten', 'error-logs'))}
              {meta('Menu ophalen mislukt', drillN(x?.failedScrapes, 'poging', 'pogingen', 'menu-scraper'))}
              {meta('Verborgen om menu', drillN(x ? x.menuMissing.count - x.failedScrapes : undefined, 'restaurant', 'restaurants', 'empty-dishes'))}
              <B i={Mail} onClick={() => setMail(true)}>Testmail sturen</B>
            </div>
          </Box>
        </div>
      </div>
      <AdminDialog open={mail} onOpenChange={setMail} title="Testmail sturen" type="tools">
        <ToolFrame><TestMailsCard /></ToolFrame>
      </AdminDialog>
    </>
  );
}

