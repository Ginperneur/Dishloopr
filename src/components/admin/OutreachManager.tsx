// Outreach admin: inbox first (PR #79), send-and-remove and admin BCC (PR #81), alerts and follow-up actions (PR #82).
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { AlertTriangle, Download, FileUp, Loader2, Mail, Paperclip, RefreshCw, Send } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ClaimFollowupPanel } from '@/components/admin/ClaimFollowupPanel';
import {
  CATEGORY_LABEL, MAIL_STATUS_LABEL, pendingForWave, segmentMatrix, targetsCsv,
  replyTodo, type OutreachReply, type OutreachSettings, type OutreachTarget,
} from '@/lib/outreach';
import { ReplyActionBar, loadReplyRestaurants, type ReplyRestaurant } from '@/components/admin/OutreachReplyActions';

// Outreach tables are newer than the generated types.
const db = supabase as unknown as SupabaseClient;
const SEGMENTS = [
  { id: 'zichtbaar', label: 'Online en zichtbaar' },
  { id: 'onzichtbaar_menu', label: 'Online, niet zichtbaar (menu)' },
  { id: 'uitgesloten', label: 'Uitgesloten' },
] as const;

// The full target list (16k+ rows, 1000 per request) is only needed for counts, search and the CSV.
// outreach_targets is a view: deep OFFSET pages ran into the 8 second statement timeout, so each of
// 8 id ranges is read in parallel with keyset paging (restaurant_id > last id), about 0.6 s per page.
const PAGE = 1000;
const SLICES = ['0', '2', '4', '6', '8', 'a', 'c', 'e'].map(c => `${c}0000000-0000-0000-0000-000000000000`);
async function loadSlice(from: string, to: string | undefined): Promise<OutreachTarget[]> {
  const out: OutreachTarget[] = [];
  let last: string | null = null;
  for (;;) {
    let q = db.from('outreach_targets').select('*').order('restaurant_id').limit(PAGE);
    q = last ? q.gt('restaurant_id', last) : q.gte('restaurant_id', from);
    if (to) q = q.lt('restaurant_id', to);
    const { data, error } = await q;
    if (error) throw error;
    const rows = (data ?? []) as OutreachTarget[];
    out.push(...rows);
    if (rows.length < PAGE) return out;
    last = rows[rows.length - 1].restaurant_id;
  }
}
async function loadAllTargets(): Promise<OutreachTarget[]> {
  const parts = await Promise.all(SLICES.map((from, i) => loadSlice(from, SLICES[i + 1])));
  return parts.flat();
}

// Supabase errors are plain objects, not Error instances.
const errorText = (e: unknown) => (e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : String(e));

export function OutreachManager({ onOpenRestaurant }: { onOpenRestaurant?: (restaurant: unknown) => void } = {}) {
  const [targets, setTargets] = useState<OutreachTarget[]>([]);
  const [settings, setSettings] = useState<OutreachSettings | null>(null);
  const [replies, setReplies] = useState<OutreachReply[]>([]);
  const [sentToday, setSentToday] = useState(0);
  const [loading, setLoading] = useState(true);
  const [targetsLoading, setTargetsLoading] = useState(true);
  const [replyNames, setReplyNames] = useState<Map<string, string>>(new Map());
  const [busy, setBusy] = useState<string | null>(null);

  // Inbox, settings and today's count load first; they are small and are what the admin works with.
  const refreshInbox = useCallback(async () => {
    setLoading(true);
    try {
      const day = new Date(); day.setUTCHours(0, 0, 0, 0);
      const [s, r, c] = await Promise.all([
        db.from('outreach_settings').select('*').eq('id', true).single(),
        db.from('outreach_replies').select('*').order('received_at', { ascending: false }).limit(200),
        db.from('outreach_messages').select('id', { count: 'exact', head: true }).gte('created_at', day.toISOString()).neq('status', 'failed'),
      ]);
      const rows = (r.data ?? []) as OutreachReply[];
      setSettings(s.data as OutreachSettings);
      setReplies(rows);
      setSentToday(c.count ?? 0);
      const ids = [...new Set(rows.map(x => x.restaurant_id).filter((x): x is string => !!x))];
      if (ids.length) {
        const { data } = await db.from('restaurants').select('id, name, cities(name)').in('id', ids);
        type Row = { id: string; name: string; cities: { name: string } | { name: string }[] | null };
        setReplyNames(new Map(((data ?? []) as unknown as Row[]).map(x => {
          const city = Array.isArray(x.cities) ? x.cities[0]?.name : x.cities?.name;
          return [x.id, `${x.name}${city ? `, ${city}` : ''}`] as [string, string];
        })));
      }
    } catch (e) {
      toast.error(`Laden mislukt: ${errorText(e)}`);
    } finally {
      setLoading(false);
    }
  }, []);
  // The full list follows in the background, for the counts, the segments, search and the CSV.
  const refreshTargets = useCallback(async () => {
    setTargetsLoading(true);
    try { setTargets(await loadAllTargets()); }
    catch (e) { toast.error(`Restaurants laden mislukt: ${errorText(e)}`); }
    finally { setTargetsLoading(false); }
  }, []);
  const refresh = useCallback(async () => { await Promise.all([refreshInbox(), refreshTargets()]); }, [refreshInbox, refreshTargets]);
  useEffect(() => { void refreshInbox(); void refreshTargets(); }, [refreshInbox, refreshTargets]);

  const matrix = useMemo(() => segmentMatrix(targets), [targets]);
  const pending = settings ? pendingForWave(targets, settings.wave) : 0;
  const reasons = useMemo(() => {
    const m = new Map<string, number>();
    targets.filter(t => !t.is_active).forEach(t => m.set(t.verborgen_reden ?? '(geen reden)', (m.get(t.verborgen_reden ?? '(geen reden)') ?? 0) + 1));
    return [...m].sort((a, b) => b[1] - a[1]);
  }, [targets]);

  const exportCsv = () => {
    const blob = new Blob(['﻿' + targetsCsv(targets)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `dishloopr-restaurants-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const saveSettings = async () => {
    if (!settings) return;
    setBusy('settings');
    // Only this form's own fields: the reminder fields belong to ClaimFollowupPanel and may have changed since load.
    const { enabled, wave, batch_size, daily_cap, skip_natural_persons, menu_minimum, flyer_mode } = settings;
    const { error } = await db.from('outreach_settings').update({ enabled, wave, batch_size, daily_cap, skip_natural_persons, menu_minimum, flyer_mode, updated_at: new Date().toISOString() }).eq('id', true);
    setBusy(null);
    if (error) toast.error(error.message); else { toast.success('Instellingen opgeslagen'); void refresh(); }
  };

  const runBatch = async () => {
    if (!settings || !window.confirm(`Nu maximaal ${settings.batch_size} mails versturen (golf ${settings.wave})?`)) return;
    setBusy('run');
    const { data, error } = await supabase.functions.invoke('outreach-send-wave', { body: { mode: 'run' } });
    setBusy(null);
    if (error || data?.error) toast.error(data?.error ?? error?.message);
    else toast.success(data.skipped ? `Niets verstuurd: ${data.skipped}` : `${data.sent} verstuurd, ${data.failed} mislukt`);
    if (data?.flyer_warning) toast.warning(data.flyer_warning);
    void refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={refresh} disabled={loading || targetsLoading}>
          {loading || targetsLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}Vernieuwen
        </Button>
        <Button variant="outline" onClick={exportCsv} disabled={targetsLoading || !targets.length}><Download className="mr-2 h-4 w-4" />Database downloaden (CSV, {targetsLoading ? '…' : targets.length})</Button>
        <Button onClick={runBatch} disabled={!settings || busy === 'run' || targetsLoading || pending === 0}>
          {busy === 'run' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}Volgende batch nu versturen
        </Button>
        <span className="text-sm text-muted-foreground">Nog {targetsLoading ? '…' : pending} te mailen in golf {settings?.wave ?? '…'} · vandaag {sentToday}/{settings?.daily_cap ?? '…'}</span>
      </div>

      {settings?.flyer_warning && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><span>{settings.flyer_warning}</span>
        </div>
      )}

      <Tabs defaultValue="inbox">
        <TabsList>
          <TabsTrigger value="inbox">Inbox ({replies.filter(replyTodo).length})</TabsTrigger>
          <TabsTrigger value="opvolging">Opvolging</TabsTrigger>
          <TabsTrigger value="segments">Segmenten</TabsTrigger>
          <TabsTrigger value="mail">Mail en instellingen</TabsTrigger>
        </TabsList>

        <TabsContent value="segments" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            {SEGMENTS.map(s => (
              <Card key={s.id}>
                <CardHeader className="pb-2"><CardTitle className="text-base">{s.label}</CardTitle></CardHeader>
                <CardContent className="space-y-1 text-sm">
                  {Object.entries(matrix[s.id] ?? {}).sort((a, b) => b[1] - a[1]).map(([k, n]) => (
                    <div key={k} className="flex justify-between"><span>{MAIL_STATUS_LABEL[k] ?? k}</span><span className="font-semibold">{n}</span></div>
                  ))}
                  {!matrix[s.id] && <p className="text-muted-foreground">Geen restaurants</p>}
                </CardContent>
              </Card>
            ))}
          </div>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Redenen verborgen restaurants</CardTitle></CardHeader>
            <CardContent className="text-sm">
              <p className="mb-2 text-muted-foreground">Alleen redenen met menu, gerecht of kaart (of zonder reden) en minder gerechten dan het minimum krijgen de mail over een onvolledig menu. De rest wordt niet gemaild.</p>
              {reasons.map(([r, n]) => <div key={r} className="flex justify-between"><span>{r}</span><span className="font-semibold">{n}</span></div>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="mail">{settings && <MailSettings settings={settings} onChange={setSettings} onSave={saveSettings} saving={busy === 'settings'} targets={targets} />}</TabsContent>

        <TabsContent value="inbox"><Inbox replies={replies} targets={targets} replyNames={replyNames} onChanged={refreshInbox} onOpenRestaurant={onOpenRestaurant} /></TabsContent>

        <TabsContent value="opvolging"><ClaimFollowupPanel /></TabsContent>
      </Tabs>
    </div>
  );
}

function MailSettings({ settings, onChange, onSave, saving, targets }: {
  settings: OutreachSettings; onChange: (s: OutreachSettings) => void; onSave: () => void; saving: boolean; targets: OutreachTarget[];
}) {
  const [query, setQuery] = useState('');
  const [preview, setPreview] = useState<{ subject: string; html: string; to: string; id: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q.length < 2 ? [] : targets.filter(t => t.segment !== 'uitgesloten' && t.name.toLowerCase().includes(q)).slice(0, 8);
  }, [query, targets]);

  const show = async (id: string) => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke('outreach-send-wave', { body: { mode: 'preview', restaurant_id: id } });
    setBusy(false);
    if (error || data?.error) { toast.error(data?.error ?? error?.message); return; }
    setPreview({ ...data, id });
  };
  const test = async () => {
    if (!preview) return;
    const { data: u } = await supabase.auth.getUser();
    setBusy(true);
    const { data, error } = await supabase.functions.invoke('outreach-send-wave', { body: { mode: 'test', restaurant_id: preview.id, test_email: u.user?.email } });
    setBusy(false);
    if (error || data?.error) toast.error(data?.error ?? error?.message); else toast.success(`Testmail verstuurd naar ${u.user?.email}`);
    if (data?.flyer_warning) toast.warning(data.flyer_warning);
  };
  const num = (k: 'wave' | 'batch_size' | 'daily_cap') => (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...settings, [k]: Number(e.target.value) || 1 });

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Agent instellingen</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div><Label htmlFor="o-enabled">Automatisch versturen</Label><p className="text-xs text-muted-foreground">Elke dag elke 20 minuten tussen 9 en 17 uur een batch, tot de daglimiet.</p></div>
            <Switch id="o-enabled" checked={settings.enabled} onCheckedChange={v => onChange({ ...settings, enabled: v })} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div><Label htmlFor="o-wave">Golf</Label><Input id="o-wave" type="number" min={1} value={settings.wave} onChange={num('wave')} /></div>
            <div><Label htmlFor="o-batch">Per batch</Label><Input id="o-batch" type="number" min={1} max={200} value={settings.batch_size} onChange={num('batch_size')} /></div>
            <div><Label htmlFor="o-cap">Per dag</Label><Input id="o-cap" type="number" min={1} max={2000} value={settings.daily_cap} onChange={num('daily_cap')} /></div>
          </div>
          <div className="flex items-center justify-between gap-4">
            <div><Label htmlFor="o-np">Eenmanszaken en vof overslaan</Label><p className="text-xs text-muted-foreground">De wet vraagt bij natuurlijke personen vooraf toestemming voor ongevraagde mail.</p></div>
            <Switch id="o-np" checked={settings.skip_natural_persons} onCheckedChange={v => onChange({ ...settings, skip_natural_persons: v })} />
          </div>
          <div>
            <Label htmlFor="o-min">Minimaal aantal gerechten om zichtbaar te worden</Label>
            <Input id="o-min" type="number" min={1} max={50} className="w-28" value={settings.menu_minimum} onChange={e => onChange({ ...settings, menu_minimum: Math.max(1, Number(e.target.value) || 1) })} />
            <p className="mt-1 text-xs text-muted-foreground">Drankjes tellen niet mee. Een verborgen restaurant komt automatisch online zodra het dit aantal haalt, en mail B noemt dit getal.</p>
          </div>
          <FlyerSettings mode={settings.flyer_mode} onMode={m => onChange({ ...settings, flyer_mode: m })} />
          <Button onClick={onSave} disabled={saving}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Opslaan</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Mail bekijken en testen</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <Input placeholder="Zoek een restaurant" value={query} onChange={e => setQuery(e.target.value)} aria-label="Zoek een restaurant" />
          {matches.map(m => (
            <button key={m.restaurant_id} onClick={() => show(m.restaurant_id)} className="flex w-full items-center justify-between rounded border px-3 py-2 text-left text-sm hover:bg-muted">
              <span>{m.name} <span className="text-muted-foreground">{m.stad}</span></span>
              <Badge variant="secondary">{m.segment === 'zichtbaar' ? 'zichtbaar' : 'menu'}</Badge>
            </button>
          ))}
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {preview && (
            <>
              <p className="text-sm"><b>Aan:</b> {preview.to ?? 'geen adres'}<br /><b>Onderwerp:</b> {preview.subject}</p>
              <iframe title="Voorbeeld mail" srcDoc={preview.html} sandbox="" className="h-[520px] w-full rounded border bg-white" />
              <Button variant="outline" onClick={test} disabled={busy}><Mail className="mr-2 h-4 w-4" />Stuur testmail naar mij</Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

const FLYER_PATH = 'outreach/dishloopr-flyer.pdf';
const FLYER_MODES = [
  { id: 'bijlage', label: 'Als bijlage' },
  { id: 'link', label: 'Als downloadlink' },
  { id: 'uit', label: 'Niet meesturen' },
] as const;

function FlyerSettings({ mode, onMode }: { mode: OutreachSettings['flyer_mode']; onMode: (m: OutreachSettings['flyer_mode']) => void }) {
  const [busy, setBusy] = useState(false);
  // The bucket is private: open the current flyer through a short-lived signed link.
  const view = async () => {
    const { data, error } = await supabase.storage.from('marketing').createSignedUrl(FLYER_PATH, 300);
    if (error || !data?.signedUrl) { toast.error('Nog geen flyer geüpload'); return; }
    window.open(data.signedUrl, '_blank', 'noopener');
  };
  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.type !== 'application/pdf') { toast.error('Alleen pdf'); return; }
    setBusy(true);
    const { error } = await supabase.storage.from('marketing').upload(FLYER_PATH, file, { upsert: true, contentType: 'application/pdf', cacheControl: '300' });
    setBusy(false);
    if (error) toast.error(error.message); else toast.success('Flyer geüpload');
  };
  return (
    <div className="space-y-2 rounded-lg border p-3">
      <Label>Flyer voor eigenaren</Label>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Flyer meesturen">
        {FLYER_MODES.map(m => (
          <Button key={m.id} type="button" size="sm" role="radio" aria-checked={mode === m.id} variant={mode === m.id ? 'default' : 'outline'} onClick={() => onMode(m.id)}>{m.label}</Button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Een bijlage valt meer op, een link maakt de mail lichter en landt minder snel in spam. Is de flyer onbereikbaar, dan gaan de mails zonder flyer en zie je hier bovenaan een waarschuwing.</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" size="sm" variant="outline" disabled={busy} asChild>
          <label className="cursor-pointer">
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileUp className="mr-2 h-4 w-4" />}Flyer uploaden (pdf)
            <input type="file" accept="application/pdf" className="sr-only" onChange={upload} />
          </label>
        </Button>
        <Button type="button" size="sm" variant="link" className="min-h-11 px-0" onClick={view}>Huidige flyer bekijken</Button>
      </div>
    </div>
  );
}

// "te doen": needs an answer, or an action that was never marked done (old replies included).
const INBOX_FILTERS: { id: string; label: string; match: (r: OutreachReply) => boolean }[] = [
  { id: 'te_doen', label: 'te doen', match: replyTodo },
  { id: 'te_beoordelen', label: 'te beoordelen', match: r => r.status === 'te_beoordelen' },
  { id: 'beantwoord', label: 'beantwoord', match: r => r.status === 'beantwoord' },
  { id: 'afgehandeld', label: 'afgehandeld', match: r => r.status === 'afgehandeld' },
  { id: 'automatisch', label: 'automatisch', match: r => r.status === 'automatisch' },
  { id: 'development', label: 'development', match: r => !!r.development_op },
  { id: 'alle', label: 'alle', match: () => true },
];

function Inbox({ replies, targets, replyNames, onChanged, onOpenRestaurant }: {
  replies: OutreachReply[]; targets: OutreachTarget[]; replyNames: Map<string, string>; onChanged: () => void;
  onOpenRestaurant?: (restaurant: unknown) => void;
}) {
  const [filter, setFilter] = useState('te_doen');
  const names = useMemo(() => new Map([...replyNames, ...targets.map(t => [t.restaurant_id, `${t.name}${t.stad ? `, ${t.stad}` : ''}`] as [string, string])]), [targets, replyNames]);
  // Opt-out requests linked to replies: they decide which follow-up action is still open on a card.
  const [requests, setRequests] = useState<Map<string, LinkedRequest>>(new Map());
  const [info, setInfo] = useState<Map<string, ReplyRestaurant>>(new Map());
  const loadRequests = useCallback(async () => {
    const ids = replies.map(r => r.id);
    if (!ids.length) { setRequests(new Map()); return; }
    const { data } = await db.from('restaurant_optout_requests').select('id, restaurant_id, status, soort, outreach_reply_id').in('outreach_reply_id', ids);
    setRequests(new Map(((data ?? []) as LinkedRequest[]).map(r => [r.outreach_reply_id, r])));
    setInfo(await loadReplyRestaurants([...new Set(replies.map(r => r.restaurant_id).filter((x): x is string => !!x))]));
  }, [replies]);
  useEffect(() => { void loadRequests(); }, [loadRequests]);
  const changed = () => { onChanged(); void loadRequests(); };
  const active = INBOX_FILTERS.find(f => f.id === filter) ?? INBOX_FILTERS[0];
  const list = replies
    .filter(active.match)
    .sort((a, b) => (filter === 'te_beoordelen' ? (b.deal_kans ?? 0) - (a.deal_kans ?? 0) : 0) || b.received_at.localeCompare(a.received_at));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {INBOX_FILTERS.map(f => (
          <Button key={f.id} size="sm" variant={filter === f.id ? 'default' : 'outline'} onClick={() => setFilter(f.id)}>
            {f.label} ({replies.filter(f.match).length})
          </Button>
        ))}
      </div>
      {list.length === 0 && <p className="text-sm text-muted-foreground">Geen antwoorden in deze lijst.</p>}
      {list.map(r => (
        <ReplyCard key={r.id} reply={r} restaurant={r.restaurant_id ? names.get(r.restaurant_id) : undefined} request={requests.get(r.id)}
          info={r.restaurant_id ? info.get(r.restaurant_id) : undefined} onOpenRestaurant={onOpenRestaurant} onChanged={changed} />
      ))}
    </div>
  );
}

type LinkedRequest = { id: string; restaurant_id: string | null; status: string | null; soort: string; outreach_reply_id: string };

function ReplyCard({ reply, restaurant, request, info, onOpenRestaurant, onChanged }: {
  reply: OutreachReply; restaurant?: string; request?: LinkedRequest; info?: ReplyRestaurant;
  onOpenRestaurant?: (restaurant: unknown) => void; onChanged: () => void;
}) {
  const [text, setText] = useState(reply.concept_antwoord ?? '');
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<{ filename: string; url: string }[] | null>(null);
  const prio = reply.prioriteit === 'hoog' ? 'destructive' : reply.prioriteit === 'laag' ? 'outline' : 'secondary';

  const send = async () => {
    if (!window.confirm(`Antwoord versturen naar ${reply.from_email}?`)) return;
    setBusy(true);
    const { data, error } = await supabase.functions.invoke('outreach-reply', { body: { mode: 'send', reply_id: reply.id, text } });
    setBusy(false);
    if (error || data?.error) toast.error(data?.error ?? error?.message); else { toast.success('Verstuurd'); onChanged(); }
  };
  // Removal request: remove the restaurant (Afmeldingen request linked to this reply), then send the confirmation.
  const requestOpen = !!request && request.soort === 'verwijderen' && request.status !== 'afgehandeld' && request.status !== 'afgewezen';
  // Removal for a reply that was already answered (or answered elsewhere): remove only.
  const removeOnly = async () => {
    if (!request?.restaurant_id) { toast.error('Geen restaurant gekoppeld. Verwijder het via Wachtrijen, Afmeldingen.'); return; }
    if (!window.confirm(`${restaurant ?? 'Dit restaurant'} verwijderen?\n\nDe pagina gaat offline en blijft offline, de contactgegevens worden gewist en het restaurant wordt nooit meer gemaild.`)) return;
    setBusy(true);
    const { error } = await db.rpc('admin_remove_restaurant_on_request', { p_request_id: request.id, p_restaurant_id: request.restaurant_id });
    setBusy(false);
    if (error) toast.error(error.message); else { await markDone(); toast.success('Restaurant verwijderd'); onChanged(); }
  };
  // Wrong person: stop mailing this address for this restaurant and remember it, so it is never mailed again.
  const unlinkEmail = async () => {
    if (!reply.restaurant_id) { toast.error('Geen restaurant gekoppeld aan dit antwoord'); return; }
    if (!window.confirm(`${reply.from_email} loskoppelen van ${restaurant ?? 'dit restaurant'}?\n\nDit adres wordt nooit meer gemaild. Het restaurant kan later een ander adres krijgen.`)) return;
    setBusy(true);
    const { data: contact } = await db.from('restaurant_contacts').select('email').eq('restaurant_id', reply.restaurant_id).maybeSingle();
    if (contact?.email && contact.email.toLowerCase() === reply.from_email.toLowerCase()) {
      const { error } = await db.from('restaurant_contacts').update({ email: null, email_kwaliteit: null, updated_at: new Date().toISOString() }).eq('restaurant_id', reply.restaurant_id);
      if (error) { setBusy(false); toast.error(error.message); return; }
    }
    const { error } = await db.from('restaurant_optout_requests').insert({
      email: reply.from_email, naam_aanvrager: reply.from_name, restaurant_id: reply.restaurant_id,
      restaurant_naam: (restaurant ?? reply.subject ?? 'Onbekend restaurant').split(',')[0], soort: 'geen_mail',
      toelichting: 'Verkeerde persoon: adres losgekoppeld vanuit Outreach', status: 'afgehandeld',
      afgehandeld_op: new Date().toISOString(), outreach_reply_id: reply.id,
    });
    setBusy(false);
    if (error) toast.error(error.message); else { await markDone(); toast.success('E-mailadres losgekoppeld'); onChanged(); }
  };
  const sendAndRemove = async () => {
    const { data: req } = await db.from('restaurant_optout_requests').select('id, restaurant_id, status').eq('outreach_reply_id', reply.id).maybeSingle();
    if (!req) { toast.error('Geen verwijderverzoek gevonden bij dit antwoord. Handel het af via Wachtrijen, Afmeldingen.'); return; }
    if (!req.restaurant_id) { toast.error('Geen restaurant gekoppeld. Verwijder het via Wachtrijen, Afmeldingen.'); return; }
    if (!window.confirm(`${restaurant ?? 'Dit restaurant'} verwijderen en het antwoord versturen naar ${reply.from_email}?\n\nDe pagina gaat offline en blijft offline, de contactgegevens worden gewist en het restaurant wordt nooit meer gemaild.`)) return;
    setBusy(true);
    if (req.status !== 'afgehandeld') {
      const { error: rmErr } = await db.rpc('admin_remove_restaurant_on_request', { p_request_id: req.id, p_restaurant_id: req.restaurant_id });
      if (rmErr) { setBusy(false); toast.error(rmErr.message); return; }
    }
    await markDone();
    const { data, error } = await supabase.functions.invoke('outreach-reply', { body: { mode: 'send', reply_id: reply.id, text } });
    setBusy(false);
    if (error || data?.error) toast.error(`Restaurant verwijderd, maar versturen mislukt: ${data?.error ?? error?.message}`);
    else { toast.success('Restaurant verwijderd en bevestiging verstuurd'); onChanged(); }
  };
  // The removal or unlink itself is the action, so the card no longer counts as "te doen" for it.
  const markDone = async () => { await db.from('outreach_replies').update({ actie_afgerond_op: new Date().toISOString() }).eq('id', reply.id); };
  const close = async () => {
    const { error } = await db.from('outreach_replies').update({ status: 'afgehandeld' }).eq('id', reply.id);
    if (error) toast.error(error.message); else onChanged();
  };
  const attachments = async () => {
    const { data, error } = await supabase.functions.invoke('outreach-reply', { body: { mode: 'attachments', reply_id: reply.id } });
    if (error || data?.error) toast.error(data?.error ?? error?.message); else setFiles(data.attachments);
  };

  return (
    <Card>
      <CardContent className="space-y-3 pt-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{restaurant ?? reply.from_name ?? reply.from_email}</span>
          <span className="text-sm text-muted-foreground">{reply.from_email} · {new Date(reply.received_at).toLocaleString('nl-NL')}</span>
          {reply.categorie && <Badge>{CATEGORY_LABEL[reply.categorie] ?? reply.categorie}</Badge>}
          {reply.prioriteit && <Badge variant={prio}>{reply.prioriteit}</Badge>}
          {reply.deal_kans !== null && <Badge variant="outline">deal {reply.deal_kans}%</Badge>}
        </div>
        {reply.classify_error && <p className="text-sm text-destructive">Kwalificatie mislukt: {reply.classify_error}</p>}
        {reply.samenvatting && <p className="text-sm">{reply.samenvatting}</p>}
        {reply.aanbevolen_actie && <p className="text-sm"><b>Actie:</b> {reply.aanbevolen_actie}</p>}
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground">Originele mail: {reply.subject}</summary>
          <pre className="mt-2 whitespace-pre-wrap rounded bg-muted p-3 font-sans">{reply.body_text}</pre>
        </details>
        {reply.attachments?.length > 0 && (
          <div className="text-sm">
            <Button size="sm" variant="outline" onClick={attachments}><Paperclip className="mr-2 h-4 w-4" />{reply.attachments.length} bijlage(n) openen</Button>
            {files?.map(f => <a key={f.url} href={f.url} target="_blank" rel="noreferrer" className="ml-3 text-primary underline">{f.filename}</a>)}
          </div>
        )}
        <ReplyActionBar reply={reply} info={info} name={restaurant} requestOpen={requestOpen} unlinked={!!request && request.soort === 'geen_mail'} busy={busy}
          answered={reply.status === 'beantwoord'} onRemove={removeOnly} onUnlink={unlinkEmail} onOpenRestaurant={onOpenRestaurant} onChanged={onChanged} />
        {reply.status === 'beantwoord' ? (
          <pre className="whitespace-pre-wrap rounded border p-3 font-sans text-sm"><b>Jouw antwoord{reply.answered_at ? ` (${new Date(reply.answered_at).toLocaleString('nl-NL')})` : ''}:</b>{'\n'}{reply.answer_text}</pre>
        ) : (
          <>
            <Textarea value={text} onChange={e => setText(e.target.value)} rows={7} aria-label="Antwoord" />
            <div className="flex gap-2">
              {reply.categorie === 'verwijderen' ? (
                <Button variant="destructive" onClick={sendAndRemove} disabled={busy || text.trim().length < 5}>{busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}Verstuur en verwijder restaurant</Button>
              ) : (
                <Button onClick={send} disabled={busy || text.trim().length < 5}>{busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}Verstuur antwoord</Button>
              )}
              {reply.status !== 'afgehandeld' && <Button variant="outline" onClick={close}>Afgehandeld zonder antwoord</Button>}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
