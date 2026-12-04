import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useLaunchDate } from '@/hooks/useLaunchDate';
import { useActivityLog } from '@/hooks/useActivityLog';
import { approveClaimRequest, rejectClaimRequest } from '@/lib/claimApproval';
import { TestMailsCard } from './TestMailsCard';
import { KeepAlive } from './KeepAlive';
import { renderSection, preloadSection, type SectionContext } from './adminSections';
import {
  QUEUE_SNAPSHOT_KEY, ageLabel, fetchQueueSnapshot, workingDaysSince, type QueueSnapshot, type QueueStat,
} from './adminQueues';
import { ADMIN_GROUPS, type AdminBadgeKey } from './adminNav';
import { Loader2, CheckCircle2, Check, X, LayoutDashboard } from 'lucide-react';

// Some tables are not in the generated types yet.
const db = supabase as any;

type BulkKey = 'claims' | 'dishes' | 'reviews';
type RowKey = AdminBadgeKey | 'menuMissing';

interface QueueRow {
  key: RowKey;
  label: string;
  description: string;
  section: string;
  /** Working days we promise to handle an item in, if any. */
  sla?: number;
  bulk?: BulkKey;
  /** A large standing backlog: listed, but left out of the open total. */
  backlog?: boolean;
}

const ROWS: QueueRow[] = [
  { key: 'claims', label: 'Claims', description: 'Eigenaren wachten op toegang', section: 'claims', sla: 2, bulk: 'claims' },
  { key: 'menuService', label: 'Menuservice', description: 'Betaald, handmatig leveren', section: 'package-orders', sla: 3 },
  { key: 'support', label: 'Support-escalaties', description: 'De AI-klantenservice kwam er niet uit', section: 'support', sla: 1 },
  { key: 'contact', label: 'Contactberichten', description: 'Vragen en meldingen via het formulier', section: 'contact', sla: 1 },
  { key: 'outreachReplies', label: 'Outreach-antwoorden', description: 'Eigenaren die reageerden op een mailgolf', section: 'outreach', sla: 1 },
  { key: 'edits', label: 'Wijzigingen', description: 'Naam of beschrijving, niet automatisch goedgekeurd', section: 'edits', sla: 2 },
  { key: 'tagRequests', label: 'Tag-aanvragen', description: 'Keuken-, sfeer- of conceptlabels van eigenaren', section: 'tag-requests', sla: 2 },
  { key: 'eventReleases', label: 'Evenementen', description: 'Specials van eigenaren vrijgeven', section: 'event-releases', sla: 2 },
  { key: 'optouts', label: 'Afmeldingen', description: 'Restaurants die eruit of iets aangepast willen', section: 'optouts', sla: 2 },
  { key: 'reviews', label: 'Reviews', description: 'In moderatie', section: 'reviews', bulk: 'reviews' },
  { key: 'dishes', label: 'Gerecht-suggesties', description: 'Screen eerst automatisch, dan de rest met de hand', section: 'dish-approval', bulk: 'dishes', backlog: true },
  { key: 'suggestions', label: 'Restaurant-suggesties', description: 'Ingediend door bezoekers', section: 'suggestions' },
  { key: 'discovery', label: 'Discovery', description: 'Nieuw gevonden restaurants beoordelen', section: 'discovery', backlog: true },
  { key: 'manualReview', label: 'Handmatig nakijken', description: 'Gemarkeerd om te controleren', section: 'manual-review', backlog: true },
  { key: 'menuMissing', label: 'Menu ontbreekt', description: 'Verborgen om hun menu of mislukte scrape', section: 'empty-dishes', backlog: true },
];

const OVERVIEW = 'overview';
/** Sections that live in the Vandaag group: their own `?section=` value opens them here. */
const TODAY_IDS = new Set(ADMIN_GROUPS.find((g) => g.id === 'today')!.tabs.map((t) => t.id));

type Status = 'late' | 'due' | 'ok' | 'open' | 'empty';
const STATUS_ORDER: Record<Status, number> = { late: 0, due: 1, ok: 2, open: 3, empty: 4 };
const STATUS_LABEL: Record<Status, string> = { late: 'Te laat', due: 'Vandaag', ok: 'Op tijd', open: 'Open', empty: '' };
const STATUS_CLASS: Record<Status, string> = {
  late: 'bg-destructive/10 text-destructive',
  due: 'bg-orange-500/10 text-orange-700 dark:text-orange-300',
  ok: 'bg-green-600/10 text-green-700 dark:text-green-300',
  open: 'bg-muted text-muted-foreground',
  empty: '',
};

function statusFor(row: QueueRow, stat: QueueStat): Status {
  if (stat.count === 0) return 'empty';
  if (!row.sla || !stat.oldest) return 'open';
  const age = workingDaysSince(stat.oldest);
  if (age > row.sla) return 'late';
  if (age === row.sla) return 'due';
  return 'ok';
}

const sinceDays = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

interface TodayExtras {
  menuMissing: QueueStat;
  claimedRestaurants: number;
  uitgelicht: number;
  ownerPro: number;
  week: { claims: number; users: number; reviews: number; replies: number };
  errors24h: number;
  failedScrapes: number;
}

async function fetchExtras(): Promise<TodayExtras> {
  const head = { count: 'exact' as const, head: true };
  const weekAgo = sinceDays(7);
  const [
    hiddenNoReason, hiddenMenu, failedScrapes, claimed, uitgelicht, pro,
    wClaimsNew, wClaimsLegacy, wUsers, wReviews, wReplies, errors,
  ] = await Promise.all([
    db.from('restaurants_verborgen').select('id', head).is('reden', null),
    db.from('restaurants_verborgen').select('id', head).filter('reden', 'imatch', 'menu|gerecht|kaart|dish'),
    db.from('scrape_queue').select('id', head).eq('status', 'failed'),
    supabase.from('restaurants').select('id', head).not('claimed_by_owner_id', 'is', null),
    db.from('package_orders').select('id', head).eq('package', 'founding_partner').in('status', ['active', 'trialing', 'past_due']),
    supabase.from('owner_pro_subscriptions').select('id', head).eq('status', 'active'),
    supabase.from('restaurant_claims').select('id', head).gte('created_at', weekAgo),
    supabase.from('claim_requests').select('id', head).gte('created_at', weekAgo),
    supabase.from('profiles').select('id', head).gte('created_at', weekAgo),
    supabase.from('reviews').select('id', head).gte('created_at', weekAgo),
    db.from('outreach_replies').select('id', head).gte('received_at', weekAgo),
    supabase.from('error_logs').select('id', head).gte('created_at', sinceDays(1)),
  ]);
  return {
    menuMissing: { count: (hiddenNoReason.count || 0) + (hiddenMenu.count || 0) + (failedScrapes.count || 0), oldest: null },
    claimedRestaurants: claimed.count || 0,
    uitgelicht: uitgelicht.count || 0,
    ownerPro: pro.count || 0,
    week: {
      claims: (wClaimsNew.count || 0) + (wClaimsLegacy.count || 0),
      users: wUsers.count || 0,
      reviews: wReviews.count || 0,
      replies: wReplies.count || 0,
    },
    errors24h: errors.count || 0,
    failedScrapes: failedScrapes.count || 0,
  };
}

/** Typing in a field or working in a dialog must never trigger the J/K shortcuts. */
function typingOrDialog(e: KeyboardEvent) {
  const el = e.target as HTMLElement | null;
  if (e.metaKey || e.ctrlKey || e.altKey) return true;
  if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return true;
  return !!document.querySelector('[role="dialog"], [role="alertdialog"]');
}

/**
 * Vandaag: the work list. Queues on the left in deadline order, the chosen queue's own screen on the
 * right, so every action keeps its existing, tested logic. J/K walks the list; when a queue empties,
 * the next one opens by itself.
 */
export function AdminToday({ ctx }: { ctx: SectionContext }) {
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const rootRef = useRef<HTMLDivElement>(null);
  // Faster while working the list, so a handled item drops off quickly. One request with admin_queue_snapshot.
  const { data: snapshot } = useQuery({ queryKey: QUEUE_SNAPSHOT_KEY, queryFn: fetchQueueSnapshot, refetchInterval: 20_000 });
  const { data: extras } = useQuery({ queryKey: ['admin-today-extras'], queryFn: fetchExtras, refetchInterval: 5 * 60_000 });

  const rows = useMemo(() => {
    if (!snapshot || !extras) return [];
    const statFor = (key: RowKey): QueueStat =>
      key === 'menuMissing' ? extras.menuMissing : (snapshot as QueueSnapshot)[key];
    return ROWS.map((row) => {
      const stat = statFor(row.key);
      return { row, stat, status: statusFor(row, stat) };
    }).sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.stat.count - a.stat.count);
  }, [snapshot, extras]);
  const open = rows.filter((r) => r.status !== 'empty');
  const empty = rows.filter((r) => r.status === 'empty');

  // Which queue is open: a Vandaag section in the URL, `?open=` for queues that live elsewhere,
  // or else the most urgent queue. Remembered while another admin page is open.
  const section = params.get('section') ?? 'today';
  const urlChoice = section !== 'today' && TODAY_IDS.has(section) ? section : section === 'today' ? params.get('open') : undefined;
  const lastChoice = useRef<string | null>(null);
  if (urlChoice !== undefined) lastChoice.current = urlChoice;
  const selected = lastChoice.current ?? open[0]?.row.section ?? OVERVIEW;

  const select = (id: string) => {
    setParams(TODAY_IDS.has(id) && id !== 'today' ? { section: id } : { section: 'today', open: id });
  };

  // List order for J/K: overview first, then the open queues, then the selected one if it is empty.
  const order = [OVERVIEW, ...open.map((r) => r.row.section)];
  if (!order.includes(selected)) order.push(selected);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!rootRef.current?.offsetParent || typingOrDialog(e)) return;
      const k = e.key.toLowerCase();
      if (k !== 'j' && k !== 'k') return;
      e.preventDefault();
      const i = order.indexOf(selected);
      const next = order[(i + (k === 'j' ? 1 : -1) + order.length) % order.length];
      select(next);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Inbox zero per queue: when the open queue runs empty, move on to the next one.
  // Only a drop to zero on the same queue counts; opening an empty queue on purpose does not.
  const prev = useRef<{ section: string; count: number | null }>({ section: '', count: null });
  const selectedRow = rows.find((r) => r.row.section === selected);
  useEffect(() => {
    const count = selectedRow?.stat.count ?? null;
    if (prev.current.section === selected && (prev.current.count ?? 0) > 0 && count === 0) {
      const next = open[0];
      toast.success(`${selectedRow!.row.label} is leeg${next ? `, door naar ${next.row.label}` : ''}`);
      select(next ? next.row.section : OVERVIEW);
    }
    prev.current = { section: selected, count };
  }, [selected, selectedRow?.stat.count]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!snapshot || !extras) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" aria-label="Laden" />
        </CardContent>
      </Card>
    );
  }

  const late = rows.filter((r) => r.status === 'late').length;
  const total = open.filter((r) => !r.row.backlog).reduce((s, r) => s + r.stat.count, 0);

  return (
    <div ref={rootRef} className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
      <nav aria-label="Wachtrijen" className="lg:sticky lg:top-20 lg:self-start">
        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
          {late > 0 && <span className="rounded-full bg-destructive/10 px-2 py-0.5 font-semibold text-destructive">{late} te laat</span>}
          <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">{total.toLocaleString('nl-NL')} wachten op je</span>
          <span className="ml-auto text-muted-foreground"><kbd className="rounded border px-1">J</kbd> <kbd className="rounded border px-1">K</kbd> volgende</span>
        </div>
        <ul className="overflow-hidden rounded-lg border border-border/60 bg-card">
          <RailItem
            active={selected === OVERVIEW}
            onSelect={() => select(OVERVIEW)}
            title={<span className="flex items-center gap-1.5"><LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" /> Overzicht</span>}
            sub="Launch, cijfers en systeemstatus"
          />
          {open.length === 0 && (
            <li className="flex items-center gap-2 border-t border-border/60 px-3 py-3 text-sm text-green-700 dark:text-green-400">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Alle wachtrijen zijn leeg
            </li>
          )}
          {open.map(({ row, stat, status }) => (
            <RailItem
              key={row.key}
              active={selected === row.section}
              onSelect={() => select(row.section)}
              onIntent={() => preloadSection(row.section)}
              title={row.label}
              sub={`${stat.count.toLocaleString('nl-NL')} open${stat.oldest ? ` · oudste ${ageLabel(stat.oldest)}` : ''}`}
              pill={status !== 'open' ? <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_CLASS[status]}`}>{STATUS_LABEL[status]}</span> : undefined}
            />
          ))}
        </ul>
        {empty.length > 0 && (
          <details className="mt-2 text-xs text-muted-foreground">
            <summary className="cursor-pointer hover:text-foreground">{empty.length} lege wachtrijen</summary>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {empty.map(({ row }) => (
                <button key={row.key} type="button" onClick={() => select(row.section)} className="rounded-full border border-border/60 px-2.5 py-1 hover:bg-muted/50">
                  {row.label}
                </button>
              ))}
            </div>
          </details>
        )}
      </nav>

      <section aria-label={selectedRow?.row.label ?? 'Overzicht'} className="min-w-0">
        {selectedRow && (
          <div className="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="text-lg font-semibold">{selectedRow.row.label}</h2>
            <p className="text-sm text-muted-foreground">
              {selectedRow.row.description}
              {selectedRow.row.sla ? ` · belofte: ${selectedRow.row.sla} ${selectedRow.row.sla === 1 ? 'werkdag' : 'werkdagen'}` : ''}
            </p>
          </div>
        )}
        {selectedRow?.row.bulk && selectedRow.stat.count > 0 && <QuickBulk bulk={selectedRow.row.bulk} onDone={() => {
          queryClient.invalidateQueries({ queryKey: QUEUE_SNAPSHOT_KEY });
        }} />}
        <KeepAlive
          active={selected}
          max={5}
          render={(id) => (id === OVERVIEW ? <Overview extras={extras} snapshot={snapshot} onNavigate={ctx.onNavigate} /> : renderSection(id, ctx))}
        />
      </section>
    </div>
  );
}

function RailItem({ active, onSelect, onIntent, title, sub, pill }: {
  active: boolean; onSelect: () => void; onIntent?: () => void;
  title: React.ReactNode; sub: string; pill?: React.ReactNode;
}) {
  return (
    <li className="border-t border-border/60 first:border-t-0">
      <button
        type="button"
        onClick={onSelect}
        onMouseEnter={onIntent}
        onFocus={onIntent}
        aria-current={active ? 'page' : undefined}
        className={`flex w-full items-center gap-2 px-3 py-2.5 text-left transition-colors ${active ? 'bg-primary/10' : 'hover:bg-muted/50'}`}
      >
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-sm ${active ? 'font-semibold text-primary' : 'font-medium'}`}>{title}</span>
          <span className="block truncate text-xs text-muted-foreground">{sub}</span>
        </span>
        {pill}
      </button>
    </li>
  );
}

/** Approve or reject the 20 oldest claims, dishes or reviews in one go. */
function QuickBulk({ bulk, onDone }: { bulk: BulkKey; onDone: () => void }) {
  const { logActivity } = useActivityLog();
  const [openList, setOpenList] = useState(false);
  const [items, setItems] = useState<any[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  // Oldest first: that is the order you work a queue in.
  const load = async () => {
    setItems(null);
    if (bulk === 'claims') {
      const { data } = await supabase.from('claim_requests')
        .select('id, restaurant_id, user_id, created_at, restaurants(name)')
        .eq('status', 'pending').order('created_at', { ascending: true }).limit(20);
      setItems(data || []);
    } else if (bulk === 'dishes') {
      const { data } = await supabase.from('restaurant_dishes')
        .select('id, restaurant_id, dish_id, created_at, dishes(name), restaurants(name)')
        .eq('status', 'suggested').order('created_at', { ascending: true }).limit(20);
      setItems(data || []);
    } else {
      const { data } = await supabase.from('reviews')
        .select('id, restaurant_id, content, created_at, restaurants(name)')
        .eq('status', 'pending').order('created_at', { ascending: true }).limit(20);
      setItems(data || []);
    }
  };

  const toggleOpen = () => {
    setSelected(new Set());
    if (!openList) load();
    setOpenList((o) => !o);
  };

  const run = async (action: 'approve' | 'reject') => {
    if (selected.size === 0) return;
    setBusy(true);
    const ids = Array.from(selected);
    let done = 0;
    try {
      if (bulk === 'claims') {
        // Same steps as the Claims page, so an approved owner really gets access.
        for (const request of (items || []).filter((i) => selected.has(i.id))) {
          if (action === 'approve') await approveClaimRequest(request);
          else await rejectClaimRequest(request.id);
          await logActivity({
            actionType: action, entityType: 'claim', entityId: request.id,
            entityName: request.restaurants?.name, details: { bulk: true },
          });
          done++;
        }
      } else if (bulk === 'dishes') {
        const status = action === 'approve' ? 'approved_by_admin' : 'rejected';
        const { error } = await supabase.from('restaurant_dishes').update({ status }).in('id', ids);
        if (error) throw error;
        done = ids.length;
      } else {
        const status = action === 'approve' ? 'published' as const : 'flagged' as const;
        const { error } = await supabase.from('reviews').update({ status }).in('id', ids);
        if (error) throw error;
        done = ids.length;
      }
      toast.success(`${done} ${action === 'approve' ? 'goedgekeurd' : 'afgewezen'}`);
    } catch (e: any) {
      toast.error(`Gestopt na ${done}: ${e.message || ''}`);
    } finally {
      setSelected(new Set());
      await load();
      onDone();
      setBusy(false);
    }
  };

  const labelFor = (item: any): string => {
    if (bulk === 'claims') return item.restaurants?.name || `Restaurant ${item.restaurant_id?.slice(0, 8)}`;
    if (bulk === 'dishes') return `${item.dishes?.name || 'Gerecht'} bij ${item.restaurants?.name || 'onbekend restaurant'}`;
    return `${item.restaurants?.name || ''}: ${(item.content || '').slice(0, 80)}`;
  };

  return (
    <Card className="mb-4">
      <CardHeader className="py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="text-sm">Snel afhandelen</CardTitle>
            <CardDescription className="text-xs">
              {bulk === 'claims'
                ? 'De 20 oudste claimverzoeken. Claims met e-mail- of telefoonverificatie beoordeel je hieronder.'
                : 'De 20 oudste in één keer goedkeuren of afwijzen.'}
            </CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={toggleOpen} aria-expanded={openList}>{openList ? 'Sluiten' : 'Openen'}</Button>
        </div>
      </CardHeader>
      {openList && (
        <CardContent className="space-y-3 pt-0">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setSelected(new Set((items || []).map((i) => i.id)))} disabled={!items?.length}>Alles selecteren</Button>
            <Button size="sm" onClick={() => run('approve')} disabled={selected.size === 0 || busy}>
              {busy ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <Check className="mr-1 h-3 w-3" />}Goedkeuren ({selected.size})
            </Button>
            <Button size="sm" variant="destructive" onClick={() => run('reject')} disabled={selected.size === 0 || busy}>
              <X className="mr-1 h-3 w-3" />Afwijzen
            </Button>
          </div>
          {!items ? (
            <div className="py-4 text-center"><Loader2 className="mx-auto h-4 w-4 animate-spin text-muted-foreground" aria-label="Laden" /></div>
          ) : items.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">Geen items.</p>
          ) : (
            <div className="max-h-80 space-y-1 overflow-y-auto">
              {items.map((item) => (
                <label key={item.id} className="flex cursor-pointer items-center gap-3 rounded p-2 text-sm hover:bg-muted/50">
                  <Checkbox
                    checked={selected.has(item.id)}
                    onCheckedChange={() => setSelected((prev) => { const n = new Set(prev); if (n.has(item.id)) n.delete(item.id); else n.add(item.id); return n; })}
                  />
                  <span className="flex-1 truncate">{labelFor(item)}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{new Date(item.created_at).toLocaleDateString('nl-NL')}</span>
                </label>
              ))}
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}

function Overview({ extras, snapshot, onNavigate }: { extras: TodayExtras; snapshot: QueueSnapshot; onNavigate: (s: string) => void }) {
  const launch = useLaunchDate();
  const launchDay = new Date(`${launch.iso}T00:00:00`);
  const daysToLaunch = Math.ceil((launchDay.getTime() - Date.now()) / 86_400_000);

  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="flex flex-col gap-5 pt-6 lg:flex-row lg:items-center">
          <div className="min-w-[180px]">
            <p className="text-xs text-muted-foreground">
              {daysToLaunch > 0 ? `Soft launch op ${launch.label}` : `Live sinds ${launch.label}`}
            </p>
            <p className="font-display text-3xl font-bold text-primary">
              {daysToLaunch > 0 ? `nog ${daysToLaunch} ${daysToLaunch === 1 ? 'dag' : 'dagen'}` : 'live'}
            </p>
            <button onClick={() => onNavigate('settings')} className="mt-1 text-xs text-primary hover:underline">
              Launchdatum aanpassen
            </button>
          </div>
          <div className="grid flex-1 grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Geclaimde restaurants" value={extras.claimedRestaurants} onClick={() => onNavigate('claim-analytics')} />
            <Stat label="Uitgelicht (actief en proef)" value={extras.uitgelicht} onClick={() => onNavigate('package-orders')} />
            <Stat label="Owner Pro actief" value={extras.ownerPro} onClick={() => onNavigate('package-orders')} />
            <Stat label="Menuservice te leveren" value={snapshot.menuService.count} tone={snapshot.menuService.count ? 'warn' : undefined} onClick={() => onNavigate('package-orders')} />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Afgelopen 7 dagen</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-2 gap-3">
            <Stat label="Nieuwe claims" value={extras.week.claims} onClick={() => onNavigate('claim-analytics')} />
            <Stat label="Nieuwe gebruikers" value={extras.week.users} onClick={() => onNavigate('users')} />
            <Stat label="Nieuwe reviews" value={extras.week.reviews} onClick={() => onNavigate('reviews')} />
            <Stat label="Outreach-antwoorden" value={extras.week.replies} onClick={() => onNavigate('outreach')} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Systeemstatus</CardTitle></CardHeader>
          <CardContent className="divide-y divide-border/60">
            <Health label="Fouten bij bezoekers (24 uur)" value={extras.errors24h} bad={extras.errors24h > 0} onClick={() => onNavigate('error-logs')} />
            <Health label="Mislukte menu-scrapes" value={extras.failedScrapes} bad={extras.failedScrapes > 0} onClick={() => onNavigate('menu-scraper')} />
            <Health label="Restaurants verborgen om hun menu" value={extras.menuMissing.count - extras.failedScrapes} bad={false} onClick={() => onNavigate('empty-dishes')} />
          </CardContent>
        </Card>
      </div>

      <TestMailsCard />
    </div>
  );
}

function Stat({ label, value, tone, onClick }: { label: string; value: number; tone?: 'warn'; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg border p-3 text-left transition-colors hover:bg-muted/40 ${tone === 'warn' ? 'border-orange-500/40 bg-orange-500/5' : 'border-border/60'}`}
    >
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-2xl font-bold tabular-nums">{value.toLocaleString('nl-NL')}</p>
    </button>
  );
}

function Health({ label, value, bad, onClick }: { label: string; value: number; bad: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center justify-between gap-3 py-2.5 text-left text-sm hover:text-primary">
      <span className="flex items-center gap-2">
        <span className={`h-2.5 w-2.5 rounded-full ${bad ? 'bg-orange-500' : 'bg-green-600'}`} aria-hidden="true" />
        {label}
      </span>
      <Badge variant={bad ? 'destructive' : 'secondary'}>{value.toLocaleString('nl-NL')}</Badge>
    </button>
  );
}
