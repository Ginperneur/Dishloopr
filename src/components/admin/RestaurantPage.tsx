import { lazy, Suspense, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft, CheckCircle2, Eye, EyeOff, Image as ImageIcon, Link2, Mail, MailOpen, Plus, Send, SquarePen, Star, TrendingUp, Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { optimizedImage } from '@/lib/imageUrl';
import { OwnerProAccess } from './OwnerProAccess';
import { WebsiteDialog } from './TodayPage';
import {
  AdminDialog, B, Bars, Box, Drill, Fresh, Grid, Metrics, TabsBar, Tag, fmt, meta, money, pair, shortDate, useAdmin,
} from './ui';

const RestaurantDetailModal = lazy(() => import('./RestaurantDetailModal').then((m) => ({ default: m.RestaurantDetailModal })));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

const TABS: [string, string][] = [
  ['overzicht', 'Overzicht'],
  ['menu', 'Menu en gerechten'],
  ['eigenaar', 'Eigenaar en abonnement'],
  ['reviews', 'Reviews'],
  ['gegevens', 'Data en links'],
  ['logboek', 'Logboek'],
];
const CLICKS: [string, string][] = [['website', 'Website'], ['telefoon', 'Bellen'], ['reserveren', 'Reserveren'], ['route', 'Route']];
const DAY = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'];

/** A restaurant page of its own: a stable link per restaurant and tab, with the actions always in reach. */
export function RestaurantPage({ id, tab }: { id: string; tab: string }) {
  const { go, openRestaurant, changed } = useAdmin();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const key = ['admin-restaurant', id];
  const [dialog, setDialog] = useState<null | 'edit' | 'stats' | 'website' | 'copy'>(null);
  const [busy, setBusy] = useState(false);
  const back = (location.state as { back?: string; scroll?: number } | null) ?? null;

  const { data: r, isLoading, isError, refetch } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase.from('restaurants').select('*, cities:city_id (name)').eq('id', id).maybeSingle();
      // An ID that is not a UUID makes PostgREST answer 22P02: that is "not found", not a network error.
      if (error && error.code !== '22P02') throw error;
      return data;
    },
  });
  const details = useQuery({
    queryKey: [...key, 'details'],
    enabled: !!r,
    queryFn: async () => {
      const [metrics, dishes, reviews, owner, sent, received, contact] = await Promise.all([
        db.rpc('owner_daily_metrics', { p_restaurant_id: id, p_days: 30 }),
        supabase.from('restaurant_dishes').select('id, price, is_signature, status, dishes(name)').eq('restaurant_id', id).order('sort_order'),
        supabase.from('reviews').select('id, rating, title, body, status, created_at').eq('restaurant_id', id).order('created_at', { ascending: false }).limit(20),
        r!.claimed_by_owner_id ? supabase.from('profiles').select('name, email').eq('id', r!.claimed_by_owner_id).maybeSingle() : { data: null },
        db.from('outreach_messages').select('id, subject, status, to_email, sent_at, created_at').eq('restaurant_id', id).order('created_at', { ascending: false }).limit(10),
        db.from('outreach_replies').select('id, subject, from_email, received_at').eq('restaurant_id', id).order('received_at', { ascending: false }).limit(10),
        db.from('restaurant_contacts').select('email').eq('restaurant_id', id).maybeSingle(),
      ]);
      const rows = (metrics.data ?? []) as { dag: string; metric: string; n: number }[];
      const todayIso = new Date().toISOString().slice(0, 10);
      const sum = (m: string, day?: string) => rows.filter((x) => x.metric === m && (!day || x.dag === day)).reduce((s, x) => s + Number(x.n), 0);
      const views = [...Array(7)].map((_, i) => {
        const d = new Date(Date.now() - (6 - i) * 86_400_000);
        const iso = d.toISOString().slice(0, 10);
        return [DAY[d.getDay()] + ' ' + d.getDate(), sum('bekeken', iso)] as [string, number];
      });
      return {
        metricsOk: !metrics.error,
        viewsToday: sum('bekeken', todayIso),
        clicks: CLICKS.map(([m, l]) => [l, sum(m)] as [string, number]),
        views,
        dishes: (dishes.data ?? []) as { id: string; price: number | null; is_signature: boolean; status: string | null; dishes: { name: string } | null }[],
        dishCount: (dishes.data ?? []).length,
        reviews: (reviews.data ?? []) as { id: string; rating: number; title: string | null; body: string | null; status: string; created_at: string }[],
        owner: owner.data as { name: string | null; email: string | null } | null,
        mails: [
          ...((sent.data ?? []) as { id: string; subject: string; status: string; to_email: string; sent_at: string | null; created_at: string }[])
            .map((m) => ({ id: m.id, subject: m.subject, kind: m.status === 'sent' ? 'Verzonden' : m.status, to: m.to_email, at: m.sent_at ?? m.created_at, out: true })),
          ...((received.data ?? []) as { id: string; subject: string | null; from_email: string; received_at: string }[])
            .map((m) => ({ id: m.id, subject: m.subject ?? '(geen onderwerp)', kind: 'Ontvangen', to: m.from_email, at: m.received_at, out: false })),
        ].sort((a, b) => b.at.localeCompare(a.at)),
        contactEmail: (contact.data as { email: string | null } | null)?.email ?? null,
      };
    },
  });
  const log = useQuery({
    queryKey: [...key, 'log'],
    enabled: !!r && tab === 'logboek',
    queryFn: async () => {
      const [admin, claims] = await Promise.all([
        supabase.from('admin_activity_logs').select('id, user_id, action_type, details, created_at').eq('entity_id', id).order('created_at', { ascending: false }).limit(50),
        supabase.from('claim_activity_logs').select('id, actor_id, action_type, created_at').eq('restaurant_id', id).order('created_at', { ascending: false }).limit(50),
      ]);
      if (admin.error) throw admin.error;
      const rows = [
        ...(admin.data ?? []).map((x) => ({ id: x.id, who: x.user_id, what: x.action_type, at: x.created_at })),
        ...(claims.data ?? []).map((x) => ({ id: x.id, who: x.actor_id, what: x.action_type, at: x.created_at })),
      ].sort((a, b) => b.at.localeCompare(a.at));
      const ids = [...new Set(rows.map((x) => x.who).filter(Boolean))];
      const { data: people } = ids.length ? await supabase.from('profiles').select('id, name, email').in('id', ids) : { data: [] };
      const name = new Map((people ?? []).map((p) => [p.id, p.name || p.email || 'Beheerder']));
      return rows.map((x) => ({ ...x, who: name.get(x.who) ?? 'Systeem' }));
    },
  });

  const toBack = () => {
    if (back?.back) {
      navigate(back.back, { state: { restoreScroll: back.scroll ?? 0 } });
    } else go('restaurants');
  };
  const backLink = (
    <button type="button" className="link mb-4" onClick={toBack}>
      <ArrowLeft size={16} />Restaurants
    </button>
  );

  if (isLoading) return <>{backLink}<div className="blank" role="status">Gegevens laden…</div></>;
  if (isError) return <>{backLink}<div className="blank" role="alert">Laden mislukt. <button type="button" className="link" onClick={() => refetch()}>Opnieuw proberen</button></div></>;
  if (!r) return <>{backLink}<div className="blank" role="alert"><h2>Restaurant niet gevonden</h2><p>Er bestaat geen restaurant met deze ID.</p></div></>;

  const d = details.data;
  const city = (r.cities as { name: string } | null)?.name;
  const tabOk = TABS.some(([k]) => k === tab) ? tab : 'overzicht';
  const pro = r.owner_tier === 'pro' || r.owner_pro_override;
  const mailTo = d?.owner?.email ?? d?.contactEmail;

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: key });
    changed();
  };
  const toggle = async (label: string, fn: () => PromiseLike<{ error: { message: string } | null }>) => {
    setBusy(true);
    const { error } = await fn();
    setBusy(false);
    if (error) toast.error('Mislukt: ' + error.message);
    else { toast.success(label); refresh(); }
  };
  const linkcopy = async () => {
    try { await navigator.clipboard.writeText(window.location.href); toast.success('Link gekopieerd'); }
    catch { setDialog('copy'); }
  };

  const desc = (
    <div className="item stack">
      {meta('Adres', [r.address, city].filter(Boolean).join(', '))}
      {meta('Website', r.website_url ? (
        <span className={['broken', 'timeout'].includes(r.website_status ?? '') ? 'bad' : ''}>
          {r.website_url.replace(/^https?:\/\//, '')}
          {['broken', 'timeout'].includes(r.website_status ?? '') ? ' · Dode link' : ''}
        </span>
      ) : (
        <button type="button" className="link" onClick={() => setDialog('website')}>Aanvullen <Plus size={15} /></button>
      ))}
      {meta('Reserveren', r.zenchef_id ? 'Zenchef' : r.reservation_url ? r.reservation_url.replace(/^https?:\/\//, '') : 'Geen link')}
      {meta('Openingstijden', r.opening_hours ? 'Ingevuld' : 'Onbekend')}
      {meta('Labels', [...(r.cuisines ?? []), ...(r.ambience_tags ?? [])].slice(0, 4).join(' · ') || 'Geen labels')}
      {meta('Beoordeling', r.review_count ? `${Number(r.rating).toFixed(1).replace('.', ',')} uit 5` : 'Nog geen reviews')}
    </div>
  );
  const mailhistory = (
    <div>
      {!d ? <div className="item muted">Gegevens laden…</div> : d.mails.length === 0 ? <div className="item muted">Nog geen mails met dit restaurant.</div> : d.mails.map((m) => (
        <div className="line" key={m.id}>
          {m.out ? <Send /> : <MailOpen />}
          {pair(m.subject, m.kind + ' · ' + m.to)}
          <small>{shortDate(m.at)}</small>
        </div>
      ))}
    </div>
  );
  const mailButton = mailTo
    ? <a className="btn" href={'mailto:' + mailTo}><Mail size={16} />Mailen</a>
    : <B i={Mail} disabled title="Geen e-mailadres bekend">Mailen</B>;

  let body: ReactNode = null;
  if (tabOk === 'overzicht') body = (
    <>
      <Metrics items={[
        ['Weergaven vandaag', d ? (d.metricsOk ? fmt(d.viewsToday) : 'Niet beschikbaar') : '…', null, () => setDialog('stats')],
        ['Klikken in 30 dagen', d ? (d.metricsOk ? fmt(d.clicks.reduce((s, c) => s + c[1], 0)) : 'Niet beschikbaar') : '…', null, () => setDialog('stats')],
        ['Gerechten', d ? fmt(d.dishCount) : '…', null, () => openRestaurant(id, 'menu')],
        ['Reviews', fmt(r.review_count ?? 0), null, () => openRestaurant(id, 'reviews')],
      ]} />
      <div className="duo">
        <Box title="Restaurantgegevens" extra={<button type="button" className="link" onClick={() => openRestaurant(id, 'gegevens')}>Data en links</button>}>{desc}</Box>
        <div className="stack gap4">
          <Box title="Eigenaar" extra={<Tag t={r.claimed_by_owner_id ? 'green' : 'grey'}>{r.claimed_by_owner_id ? 'Geclaimd' : 'Niet geclaimd'}</Tag>}>
            <div className="item row">
              {r.claimed_by_owner_id
                ? pair(d?.owner?.name || d?.owner?.email || 'Eigenaar', pro ? 'Owner Pro' : 'Gratis')
                : pair('Geen eigenaar gekoppeld', r.claim_status === 'claimed_unverified' ? 'Claim in behandeling' : 'Pagina is nog vrij')}
              {mailButton}
            </div>
          </Box>
          <Box title="Mailgeschiedenis" extra={<Fresh />}>{mailhistory}</Box>
        </div>
      </div>
    </>
  );
  if (tabOk === 'menu') body = (
    <Box title={'Menu en gerechten · ' + (d ? fmt(d.dishCount) : '…')} extra={<B i={Upload} onClick={() => go('manual-menu')}>Menu uploaden</B>}>
      {d && d.dishCount ? (
        <Grid columns={['Gerecht', 'Bekend om', 'Prijs']} rows={d.dishes.map((x) => [
          x.dishes?.name ?? 'Onbekend gerecht',
          x.is_signature ? <Tag t="orange">Bekend om</Tag> : 'Nee',
          x.price != null ? money(Math.round(Number(x.price) * 100)) : '-',
        ])} />
      ) : (
        <div className="item">{d ? <>Nog geen gerechten. <Drill to="menu-scraper">Menu ophalen</Drill></> : 'Gegevens laden…'}</div>
      )}
    </Box>
  );
  if (tabOk === 'eigenaar') body = (
    <div className="duo">
      <Box title="Eigenaar en abonnement">
        <div className="item stack">
          {meta('Eigenaar', r.claimed_by_owner_id ? d?.owner?.name || d?.owner?.email || 'Eigenaar' : 'Niet geclaimd')}
          {meta('Owner Pro', pro ? 'Actief' : 'Niet actief')}
          {r.claimed_by_owner_id && <OwnerProAccess restaurantId={id} onUpdate={refresh} />}
          <div className="actions">
            {!r.claimed_by_owner_id && <Drill to="claims">Claims bekijken</Drill>}
            {mailButton}
          </div>
        </div>
      </Box>
      <Box title="Mailgeschiedenis" extra={<Fresh />}>{mailhistory}</Box>
    </div>
  );
  if (tabOk === 'reviews') body = (
    <Box title="Recente reviews">
      {!d ? <div className="item muted">Gegevens laden…</div> : d.reviews.length === 0 ? <div className="item muted">Nog geen reviews.</div> : d.reviews.map((x) => (
        <div className="item" key={x.id}>
          {pair((x.title || 'Review') + ' · ' + x.rating + ' uit 5' + (x.status !== 'published' ? ' · ' + x.status : ''), x.body)}
        </div>
      ))}
      <div className="foot"><Drill to="reviews">Reviews modereren</Drill></div>
    </Box>
  );
  if (tabOk === 'gegevens') body = (
    <div className="duo">
      <Box title="Data en links">
        {desc}
        <div className="item stack">
          {meta('Sociale media', [r.instagram_url, r.tiktok_url].filter(Boolean).map((u) => u!.replace(/^https?:\/\/(www\.)?/, '')).join(' · ') || 'Geen')}
          {meta('Coördinaten', r.geo_lat != null ? 'Ingevuld' : 'Ontbreken')}
          {meta('Reserveringslink', r.reservation_url ? r.reservation_url.replace(/^https?:\/\//, '') : <Drill to="reservation-detect">Link vinden</Drill>)}
        </div>
      </Box>
      <Box title="Foto’s" extra={<B i={ImageIcon} onClick={() => setDialog('edit')}>Foto toevoegen</B>}>
        <div className="p-4">
          {r.images?.[0]
            ? <img className="cover" src={optimizedImage(r.images[0], { width: 720 })} width={720} height={405} alt={'Sfeerfoto van ' + r.name} />
            : <p className="muted">Nog geen foto’s.</p>}
        </div>
      </Box>
    </div>
  );
  if (tabOk === 'logboek') body = (
    <Box title="Logboek" extra={<Fresh />}>
      {log.isError ? <div className="item" role="alert">Logboek laden mislukt.</div> : !log.data ? <div className="item muted">Gegevens laden…</div> : log.data.length === 0 ? <div className="item muted">Nog geen handelingen vastgelegd.</div> : (
        <Grid columns={['Datum', 'Beheerder', 'Handeling']} rows={log.data.map((x) => [shortDate(x.at), x.who, x.what])} />
      )}
    </Box>
  );

  return (
    <>
      {backLink}
      <div className="row mb-5">
        <div className="flex items-center gap-3">
          {r.images?.[0] ? <img className="portrait" src={optimizedImage(r.images[0], { width: 128 })} width={64} height={64} alt="" /> : <span className="portrait noimg" aria-hidden="true" />}
          <div>
            <h1>{r.name}</h1>
            <span className="muted">{[r.address, city].filter(Boolean).join(' · ')}</span>
          </div>
        </div>
        <div className="flex gap-2 items-center">
          <Tag t={r.is_active ? 'green' : 'grey'}>{r.is_active ? <Eye /> : <EyeOff />}{r.is_active ? 'Zichtbaar' : 'Verborgen'}</Tag>
          <B i={Link2} onClick={linkcopy}>Link kopiëren</B>
        </div>
      </div>
      <div className="fixedactions">
        <B i={r.is_active ? EyeOff : Eye} disabled={busy} onClick={() => toggle(r.is_active ? 'Verborgen' : 'Zichtbaar gemaakt', () => supabase.rpc('admin_set_restaurants_hidden' as never, { p_ids: [id], p_hidden: r.is_active } as never))}>
          {r.is_active ? 'Verbergen' : 'Tonen'}
        </B>
        <B i={r.is_featured ? CheckCircle2 : Star} aria-pressed={!!r.is_featured} disabled={busy} onClick={() => toggle(r.name + ' bijgewerkt', () => supabase.from('restaurants').update({ is_featured: !r.is_featured }).eq('id', id))}>Uitgelicht</B>
        <B i={r.is_top_listing ? CheckCircle2 : TrendingUp} aria-pressed={!!r.is_top_listing} disabled={busy} onClick={() => toggle(r.name + ' bijgewerkt', () => supabase.from('restaurants').update({ is_top_listing: !r.is_top_listing }).eq('id', id))}>Topplek</B>
        <B kind="primary" i={SquarePen} onClick={() => setDialog('edit')}>Bewerken</B>
      </div>
      <TabsBar list={TABS} value={tabOk} set={(t) => openRestaurant(id, t)} />
      <div className="stack gap4 mt-4">{body}</div>

      <AdminDialog open={dialog === 'stats'} onOpenChange={(o) => !o && setDialog(null)} title="Restaurantstatistieken">
        {d && (
          <div className="stack gap4">
            <h3>Weergaven per dag</h3>
            <Bars data={d.views} />
            <h3>Klikken in 30 dagen</h3>
            <Grid columns={['Actie', 'Klikken']} rows={d.clicks.map(([l, n]) => [l, fmt(n)])} />
          </div>
        )}
      </AdminDialog>
      <AdminDialog open={dialog === 'copy'} onOpenChange={(o) => !o && setDialog(null)} title="Kopieer deze link">
        <input className="field" autoFocus readOnly value={window.location.href} onFocus={(e) => e.target.select()} />
      </AdminDialog>
      <WebsiteDialog open={dialog === 'website'} onOpenChange={(o) => { if (!o) { setDialog(null); refresh(); } }} restaurantId={id} />
      {dialog === 'edit' && (
        <Suspense fallback={null}>
          <RestaurantDetailModal restaurant={r} open onOpenChange={(o: boolean) => { if (!o) setDialog(null); }} onUpdate={refresh} />
        </Suspense>
      )}
    </>
  );
}
