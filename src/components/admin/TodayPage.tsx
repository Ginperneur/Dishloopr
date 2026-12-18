import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpDown, ArrowUpRight, BadgeCheck, BookOpen, CalendarDays, Check, CheckCheck, ChevronDown, ChevronUp, CircleCheck,
  CircleX, ClipboardList, Clock3, CookingPot, FileText, Globe, Headphones, Inbox, Info, MessageSquare, PanelTop, Reply,
  ScanSearch, SquarePen, Star, Store, Tags, UserRoundMinus, Utensils, type LucideIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { optimizedImage } from '@/lib/imageUrl';
import { CLAIM_KIND, approveClaim, downloadProof, fetchOpenClaims, moderateClaim, rejectClaim, type OpenClaim } from '@/lib/claimActions';
import { QUEUE_SNAPSHOT_KEY, fetchQueueSnapshot, workingDaysSince, type QueueStat } from './adminQueues';
import { QUEUES, dest } from './adminRoutes';
import { renderSection } from './adminSections';
import {
  AdminDialog, B, Box, Head, Icon, Label, STATUSES, State, Status, Tag, Tick, ToolFrame, clock, meta, pair, shortDate,
  useAdmin, type QueueStatus,
} from './ui';
import { fetchExtras, TODAY_EXTRAS_KEY } from './todayData';

const ICONS: Record<string, LucideIcon> = {
  claims: BadgeCheck, contact: MessageSquare, service: CookingPot, antwoord: Reply, support: Headphones, edits: SquarePen,
  'tag-requests': Tags, 'event-releases': CalendarDays, optouts: UserRoundMinus, reviews: Star, suggestions: Store,
  'dish-approval': Utensils, discovery: ScanSearch, 'manual-review': ClipboardList, ontbreekt: BookOpen,
};

/** The existing screen a queue shows in the work area, when it has no Vandaag-specific layout. */
const QUEUE_SCREEN: Record<string, string> = { service: 'package-orders', antwoord: 'outreach', ontbreekt: 'empty-dishes' };

const today = () => {
  const s = new Date().toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return s[0].toUpperCase() + s.slice(1);
};

function statusOf(q: (typeof QUEUES)[number], stat: QueueStat): QueueStatus {
  if (!stat.count) return 'Leeg';
  if (q.back) return 'Achterstand';
  return itemStatus(q.sla, stat.oldest);
}
function itemStatus(sla: number | undefined, created: string | null): QueueStatus {
  if (!sla || !created) return 'Open';
  const age = workingDaysSince(created);
  return age > sla ? 'Te laat' : age === sla ? 'Vandaag' : 'Op tijd';
}

/** Typing in a field or working in a dialog must never trigger the J/K shortcuts. */
const busyKeys = (e: KeyboardEvent) =>
  e.metaKey || e.ctrlKey || e.altKey ||
  !!(e.target as HTMLElement | null)?.closest?.('input,textarea,select,[contenteditable=true]') ||
  !!document.querySelector('[role="dialog"],[role="alertdialog"]');

export function TodayPage({ id, active = true }: { id: string; active?: boolean }) {
  const { go } = useAdmin();
  const { data: snapshot, isError, refetch } = useQuery({ queryKey: QUEUE_SNAPSHOT_KEY, queryFn: fetchQueueSnapshot, refetchInterval: 20_000 });
  const { data: extras } = useQuery({ queryKey: TODAY_EXTRAS_KEY, queryFn: fetchExtras, refetchInterval: 5 * 60_000 });
  const [shown, setShown] = useState(false);
  const [sortNew, setSortNew] = useState(false);
  const [quick, setQuick] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const rows = useMemo(() => {
    if (!snapshot) return [];
    return QUEUES.map((q) => {
      const stat = q.badge === 'menuMissing' ? extras?.menuMissing ?? { count: 0, oldest: null } : snapshot[q.badge];
      return { ...q, name: dest(q.id)!.name, I: ICONS[q.id], stat, s: STATUSES.indexOf(statusOf(q, stat)) };
    }).sort((a, b) => a.s - b.s);
  }, [snapshot, extras]);
  const total = rows.reduce((s, r) => s + (r.back ? 0 : r.stat.count), 0);
  const current = rows.find((r) => r.id === id) ?? rows.find((r) => r.stat.count) ?? rows[0];

  // J/K between queues with work, Escape closes the mobile list. Never while typing or in a dialog.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!rootRef.current?.offsetParent || busyKeys(e)) return;
      if (e.key === 'Escape') { setShown(false); return; }
      const k = e.key.toLowerCase();
      if (k !== 'j' && k !== 'k') return;
      const list = rows.filter((r) => r.stat.count);
      if (!list.length) return;
      e.preventDefault();
      const at = list.findIndex((r) => r.id === current?.id);
      const d = list[(at + (k === 'j' ? 1 : -1) + list.length) % list.length];
      setShown(false);
      go(d.id);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  // When the open queue runs empty after work, carry on with the most urgent queue that has work.
  const prev = useRef<{ id: string; count: number }>({ id: '', count: 0 });
  useEffect(() => {
    if (!current || !active) return;
    const count = current.stat.count;
    if (prev.current.id === current.id && prev.current.count > 0 && count === 0) {
      const next = rows.find((r) => r.stat.count && r.id !== current.id);
      toast.success(current.name + ' is leeg' + (next ? ' · Verder met ' + next.name : ''));
      if (next) go(next.id);
    }
    prev.current = { id: current.id, count };
  }, [current?.id, current?.stat.count, active]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => setSortNew(false), [current?.id]);

  const head = (
    <Head title="Vandaag" sub={today()}>
      <B i={Globe} onClick={() => setQuick(true)}>Website aanvullen</B>
      <B i={PanelTop} onClick={() => go('overzicht')}>Overzicht</B>
    </Head>
  );

  if (isError) return <div ref={rootRef}>{head}<State v="fout" today retry={() => refetch()} /></div>;
  if (!snapshot || !current) return <div ref={rootRef}>{head}<State v="laden" today /></div>;

  return (
    <div ref={rootRef}>
      {head}
      {!rows.some((r) => r.stat.count) ? (
        <State today v="leeg" retry={() => refetch()} />
      ) : (
        <>
          <div className="mob mobqueues">
            <button type="button" aria-expanded={shown} onClick={() => setShown(!shown)}>
              <Inbox size={17} />
              Wachtrijen <b>{total}</b>
              <ChevronDown size={16} />
            </button>
            <button type="button" onClick={() => go('contact')}>Contactberichten ({snapshot.contact.count})</button>
          </div>
          <div className="workgrid">
            <Box cls={'rail ' + (shown ? 'show' : '')} title="Wachtrijen" extra={<div className="hint"><kbd>J</kbd><kbd>K</kbd></div>}>
              {STATUSES.map((s, i) =>
                rows.some((r) => r.s === i) && (
                  <section key={s}>
                    <div className={'eyebrow tone' + i}><span className="dot" />{s}</div>
                    {rows.filter((r) => r.s === i).map((r) => (
                      <button type="button" key={r.id} aria-current={current.id === r.id ? 'true' : undefined}
                        className={'railbtn ' + (current.id === r.id ? 'chosen' : '')}
                        onClick={() => { setShown(false); go(r.id); }}>
                        <r.I size={17} />
                        <span>{r.name}</span>
                        <b className={r.back ? 'backlog' : ''}>{r.stat.count.toLocaleString('nl-NL')}</b>
                      </button>
                    ))}
                  </section>
                ),
              )}
            </Box>
            <Box
              cls="queue"
              title={<>{current.name} <span className="number">{current.stat.count.toLocaleString('nl-NL')}</span></>}
              extra={
                <div className="flex items-center gap-3">
                  <span className="muted flex items-center gap-1">
                    {current.sla && <><Clock3 size={15} /> {current.sla} {current.sla === 1 ? 'werkdag' : 'werkdagen'}</>}
                  </span>
                  {(current.id === 'claims' || current.id === 'contact') && (
                    <button type="button" className="sort" onClick={() => setSortNew(!sortNew)}>
                      <ArrowUpDown size={15} />
                      {sortNew ? 'Nieuwste eerst' : 'Oudste eerst'}
                    </button>
                  )}
                </div>
              }
            >
              {!current.stat.count ? (
                <EmptyQueue first={rows.find((r) => r.stat.count)} />
              ) : current.id === 'claims' ? (
                <ClaimsQueue sla={current.sla} newest={sortNew} />
              ) : current.id === 'contact' ? (
                <ContactQueue sla={current.sla} newest={sortNew} />
              ) : (
                <EmbeddedQueue id={current.id} />
              )}
            </Box>
          </div>
        </>
      )}
      <WebsiteDialog open={quick} onOpenChange={setQuick} />
    </div>
  );
}

function EmptyQueue({ first }: { first?: { id: string } }) {
  const { go } = useAdmin();
  return (
    <div className="blank">
      Deze wachtrij is leeg.
      {first && (
        <button type="button" className="link" onClick={() => go(first.id)}>Naar de eerste open wachtrij</button>
      )}
    </div>
  );
}

function EmbeddedQueue({ id }: { id: string }) {
  const api = useAdmin();
  return <ToolFrame>{renderSection(QUEUE_SCREEN[id] ?? id, api)}</ToolFrame>;
}

/* ---------------------------------------------------------------- Claims */

const CLAIMS_KEY = ['admin-open-claims'];

function ClaimsQueue({ sla, newest }: { sla?: number; newest: boolean }) {
  const { user } = useAuth();
  const { changed, openRestaurant } = useAdmin();
  const queryClient = useQueryClient();
  const { data, isError, refetch } = useQuery({ queryKey: CLAIMS_KEY, queryFn: fetchOpenClaims, refetchInterval: 30_000 });
  const [open, setOpen] = useState<string | null>(null);
  const [sel, setSel] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<null | { type: 'reject' | 'verification' | 'bulk'; c?: OpenClaim } | { type: 'proof'; c: OpenClaim; file: { url: string; type: string; filename: string } }>(null);
  const [reason, setReason] = useState('');

  const list = useMemo(() => (newest ? [...(data ?? [])].reverse() : data ?? []), [data, newest]);
  // Bulk: only the oldest 20 legacy requests, so proofs and verifications are always judged one by one.
  const eligible = (data ?? []).filter((c) => c.source === 'legacy').slice(0, 20).map((c) => c.key);
  const opened = open ?? list[0]?.key ?? null;

  const done = async (message: string) => {
    toast.success(message);
    setDialog(null);
    setReason('');
    await queryClient.invalidateQueries({ queryKey: CLAIMS_KEY });
    changed();
  };
  const run = async (fn: () => Promise<unknown>, message: string) => {
    setBusy(true);
    try { await fn(); await done(message); }
    catch (e) { toast.error('Mislukt: ' + (e instanceof Error ? e.message : 'onbekende fout')); }
    finally { setBusy(false); }
  };

  const bulkApprove = async () => {
    setBusy(true);
    const picked = (data ?? []).filter((c) => sel.includes(c.key) && eligible.includes(c.key));
    const failed: string[] = [];
    for (const c of picked) {
      try { await approveClaim(c, user!.id); } catch (e) { failed.push(c.restaurantName + ': ' + (e instanceof Error ? e.message : 'fout')); }
    }
    setBusy(false);
    setSel([]);
    if (failed.length) {
      toast.error(`${picked.length - failed.length} van ${picked.length} goedgekeurd. Mislukt: ${failed.join('; ')}`, { duration: 12_000 });
      setDialog(null);
      await queryClient.invalidateQueries({ queryKey: CLAIMS_KEY });
      changed();
    } else await done(picked.length + ' aanvragen goedgekeurd');
  };

  const openProof = async (c: OpenClaim, path: string) => {
    try { setDialog({ type: 'proof', c, file: await downloadProof(path) }); }
    catch (e) { toast.error('Bewijsstuk openen lukte niet: ' + (e instanceof Error ? e.message : '')); }
  };

  if (isError) return <div className="blank" role="alert">Claims laden mislukt. <button type="button" className="link" onClick={() => refetch()}>Opnieuw proberen</button></div>;
  if (!data) return <div className="blank" role="status">Gegevens laden…</div>;

  const locked = (c: OpenClaim) => c.claimStatus === 'locked' ? 'Vergrendeld' : c.claimStatus === 'disputed' || c.status === 'disputed' ? 'Betwist' : null;

  return (
    <>
      {sel.length > 0 && (
        <div className="bulk">
          {sel.length} geselecteerd <B onClick={() => setSel([])}>Wissen</B>
          <B i={CheckCheck} kind="primary" disabled={busy} onClick={() => setDialog({ type: 'bulk' })}>Samen goedkeuren</B>
        </div>
      )}
      <div className="claimhead crow">
        <Tick label="Alle selecteerbare verzoeken" checked={eligible.length > 0 && eligible.every((k) => sel.includes(k))}
          disabled={!eligible.length} onChange={() => setSel(sel.length ? [] : eligible)} />
        <span>Restaurant</span><span>Aanvrager</span><span>Ingediend</span><span>Termijn</span><span />
      </div>
      {list.map((c) => {
        const is = opened === c.key;
        const ai = c.proof?.ai_screening;
        return (
          <div className={'claim ' + (is ? 'opened' : '')} key={c.key}>
            <div className="crow">
              <div>
                {eligible.includes(c.key)
                  ? <Tick label={'Selecteer ' + c.restaurantName} checked={sel.includes(c.key)} onChange={() => setSel(sel.includes(c.key) ? sel.filter((k) => k !== c.key) : [...sel, c.key])} />
                  : <span title="Apart beoordelen" className="spacer" />}
              </div>
              <button type="button" className="place" aria-expanded={is} onClick={() => setOpen(is ? '' : c.key)}>
                {c.restaurantPic ? <img alt="" width={40} height={40} src={optimizedImage(c.restaurantPic, { width: 80 })} /> : <span className="noimg" aria-hidden="true" />}
                {pair(c.restaurantName, c.restaurantCity)}
              </button>
              <div>{pair(c.applicant, CLAIM_KIND[c.source])}</div>
              <div>{pair(shortDate(c.createdAt), clock(c.createdAt))}</div>
              <Status s={itemStatus(sla, c.createdAt)} />
              <Icon i={is ? ChevronUp : ChevronDown} label={(is ? 'Sluit ' : 'Beoordeel ') + c.restaurantName} onClick={() => setOpen(is ? '' : c.key)} />
            </div>
            {is && (
              <div className="proof">
                <div className="flex flex-wrap gap-4 justify-between items-center">
                  <div>
                    <b className="block mb-1">{c.source === 'proof' ? 'Bewijs van eigendom' : CLAIM_KIND[c.source]}</b>
                    <span className="muted">{[c.email, c.proof?.job_title || 'Eigenaar', c.proof?.phone].filter(Boolean).join(' · ')}</span>
                  </div>
                  {c.source === 'proof' ? (
                    <div className="flex flex-wrap gap-2">
                      {c.files.length === 0 && <Tag t="amber">Geen bestand</Tag>}
                      {c.files.map((path, i) => (
                        <B key={path} i={FileText} onClick={() => openProof(c, path)}>
                          {path.split('/').pop() || 'Bewijsstuk ' + (i + 1)}
                          <ArrowUpRight />
                        </B>
                      ))}
                    </div>
                  ) : (
                    <Tag t="green"><Check />{c.source === 'legacy' ? 'Oud verzoek' : c.status === 'phone_verified' ? 'Telefoon geverifieerd' : c.status === 'email_verified' ? 'E-mail geverifieerd' : 'Wacht op verificatie'}</Tag>
                  )}
                </div>
                {c.source === 'proof' && ai?.checks && (
                  <div className="checks">
                    {([['name', 'Bedrijfsnaam'], ['postal_code', 'Postcode'], ['house_number', 'Huisnummer'], ['claimant_listed', 'Aanvrager']] as const).map(([k, l]) => (
                      <span key={k} className={ai.checks[k] ? '' : 'bad'}>{ai.checks[k] ? <CircleCheck /> : <CircleX />}{l}</span>
                    ))}
                  </div>
                )}
                <div className="actions">
                  <button type="button" className="link mr-auto" onClick={() => openRestaurant(c.restaurantId)}>
                    Restaurant bekijken<ArrowUpRight size={15} />
                  </button>
                  {c.source === 'verification' && <B onClick={() => setDialog({ type: 'verification', c })}>Meer acties</B>}
                  <B onClick={() => setDialog({ type: 'reject', c })}>Afwijzen</B>
                  {locked(c) ? <Tag t="amber">{locked(c)}</Tag> : (
                    <B i={Check} kind="primary" disabled={busy} onClick={() => run(() => approveClaim(c, user!.id), 'Claim goedgekeurd')}>Goedkeuren</B>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}
      <div className="foot"><Info size={15} />Alleen oude claimverzoeken zijn samen te behandelen. Maximaal 20 per keer.</div>

      <AdminDialog open={dialog?.type === 'reject'} onOpenChange={(o) => !o && setDialog(null)} title="Aanvraag afwijzen">
        <form className="stack" onSubmit={(e) => { e.preventDefault(); const c = dialog!.c!; run(() => rejectClaim(c, reason, user!.id), 'Aanvraag afgewezen'); }}>
          <Label title="Reden voor afwijzing">
            <textarea className="field" required name="reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          </Label>
          {dialog?.c?.source === 'proof' && <p className="muted">De reden gaat per mail naar de aanvrager.</p>}
          <B kind="danger" type="submit" disabled={busy || !reason.trim()}>Afwijzen</B>
        </form>
      </AdminDialog>

      <AdminDialog open={dialog?.type === 'verification'} onOpenChange={(o) => !o && setDialog(null)} title="Verificatie beheren">
        {dialog?.c && (
          <div className="stack">
            {pair(dialog.c.restaurantName, dialog.c.restaurantCity)}
            {([['lock', 'Vergrendelen'], ['unlock', 'Ontgrendelen'], ['dispute', 'Als betwist markeren']] as const).map(([a, l]) => (
              <B key={a} disabled={busy} onClick={() => run(() => moderateClaim(dialog.c!, a, user!.id), 'Verificatie bijgewerkt')}>{l}</B>
            ))}
          </div>
        )}
      </AdminDialog>

      <AdminDialog open={dialog?.type === 'bulk'} onOpenChange={(o) => !o && setDialog(null)} title="Selectie goedkeuren">
        <p>{sel.length} geselecteerde aanvragen goedkeuren?</p>
        <div className="actions">
          <B onClick={() => setDialog(null)}>Annuleren</B>
          <B kind="primary" disabled={busy} onClick={bulkApprove}>Goedkeuren</B>
        </div>
      </AdminDialog>

      <AdminDialog open={dialog?.type === 'proof'} onOpenChange={(o) => { if (!o) { if (dialog?.type === 'proof') URL.revokeObjectURL(dialog.file.url); setDialog(null); } }} title={dialog?.type === 'proof' ? dialog.file.filename : 'Bewijsstuk'} type="proofdlg">
        {dialog?.type === 'proof' && (
          <div className="stack">
            {dialog.file.type.startsWith('image/') ? <img src={dialog.file.url} alt="Bewijsstuk" className="max-h-[60vh] w-full object-contain" />
              : dialog.file.type === 'application/pdf' ? <iframe src={dialog.file.url} title="Bewijsstuk" className="h-[60vh] w-full" />
              : <p className="muted">Dit bestandstype kan hier niet worden getoond. Download het om het te bekijken.</p>}
            {meta('Onderneming', dialog.c.restaurantName)}
            {meta('Aanvrager', dialog.c.applicant)}
            {dialog.c.proof?.ai_screening?.kvk_number && meta('KvK', dialog.c.proof.ai_screening.kvk_number)}
            <div className="actions">
              <a className="link mr-auto" href={dialog.file.url} download={dialog.file.filename}>Downloaden</a>
              <B onClick={() => setDialog({ type: 'reject', c: dialog.c })}>Afwijzen</B>
              <B i={Check} kind="primary" disabled={busy} onClick={() => run(() => approveClaim(dialog.c, user!.id), 'Claim goedgekeurd')}>Goedkeuren</B>
            </div>
          </div>
        )}
      </AdminDialog>
    </>
  );
}

/* --------------------------------------------------------------- Contact */

interface ContactRow { id: string; subject: string; message: string; name: string | null; email: string; created_at: string; status: string; admin_notes: string | null }
const CONTACT_KEY = ['admin-open-contact'];

function ContactQueue({ sla, newest }: { sla?: number; newest: boolean }) {
  const { changed } = useAdmin();
  const queryClient = useQueryClient();
  const { data, isError, refetch } = useQuery({
    queryKey: CONTACT_KEY,
    refetchInterval: 30_000,
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any).from('contact_messages')
        .select('id, subject, message, name, email, created_at, status, admin_notes')
        .eq('status', 'nieuw').order('created_at', { ascending: true }).limit(100);
      if (error) throw error;
      return data as ContactRow[];
    },
  });
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  // Only handling locks the button: a note saved on blur must not swallow the click that caused the blur.
  const save = async (r: ContactRow, patch: Record<string, unknown>, message?: string) => {
    if (message) setBusy(r.id);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase as any).from('contact_messages').update(patch).eq('id', r.id);
    if (message) setBusy(null);
    if (error) { toast.error('Opslaan mislukt: ' + error.message); return false; }
    if (message) toast.success(message);
    return true;
  };
  // Handling is its own action: a reply mail window is not proof that anything was sent.
  const handle = async (r: ContactRow) => {
    const note = notes[r.id];
    const patch: Record<string, unknown> = { status: 'afgehandeld', handled_at: new Date().toISOString() };
    if (note !== undefined && note !== (r.admin_notes ?? '')) patch.admin_notes = note || null;
    if (await save(r, patch, 'Contactbericht afgehandeld')) {
      await queryClient.invalidateQueries({ queryKey: CONTACT_KEY });
      changed();
    }
  };

  if (isError) return <div className="blank" role="alert">Berichten laden mislukt. <button type="button" className="link" onClick={() => refetch()}>Opnieuw proberen</button></div>;
  if (!data) return <div className="blank" role="status">Gegevens laden…</div>;
  const list = newest ? [...data].reverse() : data;

  return (
    <>
      {list.map((r) => (
        <article className="item" key={r.id}>
          <div className="row">
            <h3>{r.subject}</h3>
            <Status s={itemStatus(sla, r.created_at)} />
          </div>
          <div className="muted mt-1">{[r.name, r.email, shortDate(r.created_at)].filter(Boolean).join(' · ')}</div>
          <p className="whitespace-pre-wrap">{r.message}</p>
          <input
            className="field mb-3"
            aria-label="Interne notitie"
            placeholder="Interne notitie"
            value={notes[r.id] ?? r.admin_notes ?? ''}
            onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })}
            onBlur={(e) => { if ((e.target.value || null) !== (r.admin_notes ?? null)) void save(r, { admin_notes: e.target.value || null }); }}
          />
          <div className="actions">
            <a className="btn" href={`mailto:${r.email}?subject=${encodeURIComponent('Re: ' + r.subject)}`}>
              <Reply size={16} />Antwoorden
            </a>
            <B kind="primary" i={Check} disabled={busy === r.id} onClick={() => handle(r)}>Afhandelen</B>
          </div>
        </article>
      ))}
    </>
  );
}

/* ------------------------------------------------------ Website aanvullen */

/** Manual website entry: the admin checks name and address and types the link. Nothing is suggested. */
export function WebsiteDialog({ open, onOpenChange, restaurantId }: { open: boolean; onOpenChange: (o: boolean) => void; restaurantId?: string }) {
  const { changed } = useAdmin();
  const [busy, setBusy] = useState(false);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin-website-next', restaurantId ?? null],
    enabled: open,
    queryFn: async () => {
      const base = supabase.from('restaurants').select('id, name, address, images, cities:city_id (name)').is('website_url', null);
      const { data, error } = await (restaurantId ? base.eq('id', restaurantId) : base.eq('is_active', true).order('name')).limit(1);
      if (error) throw error;
      return data[0] ?? null;
    },
  });
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const url = String(new FormData(e.currentTarget).get('website') ?? '').trim();
    if (!/^https?:\/\/[^\s.]+\.[^\s]+$/i.test(url)) { toast.error('Vul een geldige link in die begint met https://'); return; }
    setBusy(true);
    const { error } = await supabase.from('restaurants').update({ website_url: url }).eq('id', data!.id).is('website_url', null);
    setBusy(false);
    if (error) { toast.error('Opslaan mislukt: ' + error.message); return; }
    toast.success('Website opgeslagen voor ' + data!.name);
    changed();
    onOpenChange(false);
    refetch();
  };
  return (
    <AdminDialog open={open} onOpenChange={onOpenChange} title="Website aanvullen">
      {isLoading ? <p className="muted">Gegevens laden…</p> : isError ? <p role="alert">Laden mislukt.</p> : !data ? <p>Alle restaurants hebben een website.</p> : (
        <form className="stack gap4" onSubmit={submit} key={data.id}>
          <div className="place">
            {data.images?.[0] ? <img alt="" width={40} height={40} src={optimizedImage(data.images[0], { width: 80 })} /> : <span className="noimg" aria-hidden="true" />}
            {pair(data.name, [data.address, (data.cities as { name: string } | null)?.name].filter(Boolean).join(', '))}
          </div>
          <Label title="Website">
            <input autoFocus className="field" type="url" pattern="https?://.+" name="website" placeholder="https://" required />
          </Label>
          <p className="muted">Controleer de naam en het adres voordat je de link opslaat.</p>
          <div className="actions">
            <B type="button" onClick={() => onOpenChange(false)}>Annuleren</B>
            <B type="submit" kind="primary" i={Check} disabled={busy}>Opslaan</B>
          </div>
        </form>
      )}
    </AdminDialog>
  );
}
