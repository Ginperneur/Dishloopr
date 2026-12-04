// Outreach inbox: everything an owner's reply can ask for, done from the reply card itself.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { SupabaseClient } from '@supabase/supabase-js';
import { Loader2, Star } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { openConfirm } from '@/components/ui/confirm-dialog';
import { ACTION_CATEGORIES, type OutreachReply } from '@/lib/outreach';

// Outreach tables are newer than the generated types.
const db = supabase as unknown as SupabaseClient;

/** What the reply card needs to know about the restaurant behind a reply. */
export interface ReplyRestaurant {
  id: string; slug: string | null; owner_id: string | null;
  contact_email: string | null; afgemeld_op: string | null;
}

export async function loadReplyRestaurants(ids: string[]): Promise<Map<string, ReplyRestaurant>> {
  if (!ids.length) return new Map();
  const [{ data: rs }, { data: cs }] = await Promise.all([
    db.from('restaurants').select('id, slug, claimed_by_owner_id').in('id', ids),
    db.from('restaurant_contacts').select('restaurant_id, email, afgemeld_op').in('restaurant_id', ids),
  ]);
  const contacts = new Map(((cs ?? []) as { restaurant_id: string; email: string | null; afgemeld_op: string | null }[]).map(c => [c.restaurant_id, c]));
  return new Map(((rs ?? []) as { id: string; slug: string | null; claimed_by_owner_id: string | null }[]).map(r => [r.id, {
    id: r.id, slug: r.slug, owner_id: r.claimed_by_owner_id,
    contact_email: contacts.get(r.id)?.email ?? null, afgemeld_op: contacts.get(r.id)?.afgemeld_op ?? null,
  }]));
}

const now = () => new Date().toISOString();

interface Props {
  reply: OutreachReply; info?: ReplyRestaurant; name?: string;
  requestOpen: boolean; unlinked: boolean; busy: boolean; answered: boolean;
  onRemove: () => void; onUnlink: () => void;
  onOpenRestaurant?: (restaurant: unknown) => void; onChanged: () => void;
}

export function ReplyActionBar({ reply, info, name, requestOpen, unlinked, busy, answered, onRemove, onUnlink, onOpenRestaurant, onChanged }: Props) {
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<'reviews' | 'email' | null>(null);
  const [working, setWorking] = useState(false);
  const rid = reply.restaurant_id;
  const label = name?.split(',')[0] ?? 'dit restaurant';
  const needsAction = ACTION_CATEGORIES.includes(reply.categorie ?? '');
  const disabled = busy || working;

  const patch = async (values: Record<string, unknown>, msg: string) => {
    setWorking(true);
    const { error } = await db.from('outreach_replies').update(values).eq('id', reply.id);
    setWorking(false);
    if (error) toast.error(error.message); else { toast.success(msg); onChanged(); }
  };
  const setDone = (done: boolean) => patch({ actie_afgerond_op: done ? now() : null }, done ? 'Actie afgerond' : 'Actie weer open');
  const toggleDev = () => patch({ development_op: reply.development_op ? null : now() },
    reply.development_op ? 'Niet meer bij development' : 'Staat bij development');

  // Same effect as an automatic opt-out: no outreach mails and no reminders for this restaurant any more.
  const stopMail = async () => {
    if (!rid) return;
    if (!(await openConfirm({ title: `${label} geen mail meer sturen?`, description: 'Outreach-mails en herinneringen stoppen voor dit restaurant.', confirmLabel: 'Geen mail meer' }))) return;
    setWorking(true);
    const { error } = await db.from('restaurant_contacts').update({ afgemeld_op: now(), updated_at: now() }).eq('restaurant_id', rid).is('afgemeld_op', null);
    setWorking(false);
    if (error) { toast.error(error.message); return; }
    if (reply.categorie === 'afmelden' || reply.categorie === 'niet_geinteresseerd') await patch({ actie_afgerond_op: now() }, 'Afgemeld, actie afgerond');
    else { toast.success('Afgemeld voor outreach'); onChanged(); }
  };

  const openRestaurant = async () => {
    const { data, error } = await supabase.from('restaurants').select('*, cities:city_id (name)').eq('id', rid!).maybeSingle();
    if (error || !data) toast.error('Restaurant niet gevonden'); else onOpenRestaurant?.(data);
  };

  const primary: JSX.Element[] = [];
  // Before answering, a removal goes through "Verstuur en verwijder restaurant" below.
  if (reply.categorie === 'verwijderen' && requestOpen && answered) {
    primary.push(<Button key="rm" size="sm" variant="destructive" disabled={disabled} onClick={onRemove}>Verwijder restaurant</Button>);
  }
  if (reply.categorie === 'verkeerde_persoon' && !unlinked) {
    primary.push(<Button key="unlink" size="sm" variant="outline" disabled={disabled} onClick={onUnlink}>Ontkoppel e-mailadres</Button>);
  }
  if (reply.categorie === 'menu_aangeleverd' && rid) {
    primary.push(<Button key="menu" size="sm" variant="outline" onClick={() => navigate(`/admin?section=manual-menu&restaurant=${rid}`)}>Menu invoeren</Button>);
  }
  if (reply.categorie === 'wil_claimen') {
    primary.push(<Button key="claims" size="sm" variant="outline" onClick={() => navigate('/admin?section=claims')}>Open claims</Button>);
  }
  if ((reply.categorie === 'afmelden' || reply.categorie === 'niet_geinteresseerd') && rid && info && !info.afgemeld_op) {
    primary.push(<Button key="stop" size="sm" variant="outline" disabled={disabled} onClick={stopMail}>Geen mail meer</Button>);
  }

  return (
    <div className="space-y-2 rounded-md bg-muted/50 p-2">
      {primary.length > 0 && <div className="flex flex-wrap items-center gap-2"><span className="text-xs text-muted-foreground">Actie:</span>{primary}</div>}
      {rid && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Restaurant:</span>
          {onOpenRestaurant && <Button size="sm" variant="outline" onClick={openRestaurant}>Gegevens en beschrijving</Button>}
          <Button size="sm" variant="outline" onClick={() => setDialog('reviews')}>Reviews</Button>
          <Button size="sm" variant="outline" onClick={() => setDialog('email')}>E-mailadres wijzigen</Button>
          <Button size="sm" variant="outline" onClick={() => navigate('/admin?section=edits')}>Wijzigingen</Button>
          {info?.slug && <Button size="sm" variant="outline" asChild><a href={`/restaurant/${info.slug}`} target="_blank" rel="noreferrer">Bekijk pagina</a></Button>}
          {info && (info.afgemeld_op
            ? <Badge variant="outline">Afgemeld voor outreach</Badge>
            : !primary.some(b => b.key === 'stop') && <Button size="sm" variant="ghost" disabled={disabled} onClick={stopMail}>Geen mail meer</Button>)}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {needsAction && reply.status !== 'automatisch' && (reply.actie_afgerond_op
          ? <><Badge variant="secondary">Actie afgerond {new Date(reply.actie_afgerond_op).toLocaleDateString('nl-NL')}</Badge>
              <Button size="sm" variant="ghost" disabled={disabled} onClick={() => setDone(false)}>Toch nog open</Button></>
          : <Button size="sm" disabled={disabled} onClick={() => setDone(true)}>{working ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}Actie afgerond</Button>)}
        <Button size="sm" variant={reply.development_op ? 'secondary' : 'ghost'} disabled={disabled} onClick={toggleDev}>
          {reply.development_op ? 'Staat bij development (weghalen)' : 'Feedback naar development'}
        </Button>
      </div>
      {rid && dialog === 'reviews' && <ReviewsDialog restaurantId={rid} name={label} onClose={() => setDialog(null)} />}
      {rid && dialog === 'email' && <EmailDialog restaurantId={rid} info={info} name={label} onClose={() => setDialog(null)} onDone={onChanged} />}
    </div>
  );
}

type ReviewRow = { id: string; rating: number; title: string | null; body: string | null; dishes_eaten: string[] | null; status: string; created_at: string };
const REVIEW_STATUS: Record<string, string> = { published: 'Gepubliceerd', pending: 'In afwachting', flagged: 'Verborgen' };

function ReviewsDialog({ restaurantId, name, onClose }: { restaurantId: string; name: string; onClose: () => void }) {
  const [rows, setRows] = useState<ReviewRow[] | null>(null);
  const load = async () => {
    const { data, error } = await supabase.from('reviews').select('id, rating, title, body, dishes_eaten, status, created_at')
      .eq('restaurant_id', restaurantId).order('created_at', { ascending: false }).limit(100);
    if (error) toast.error(error.message);
    setRows((data ?? []) as ReviewRow[]);
  };
  useEffect(() => { void load(); }, [restaurantId]); // eslint-disable-line react-hooks/exhaustive-deps

  const setStatus = async (r: ReviewRow, status: 'published' | 'flagged') => {
    const { error } = await supabase.from('reviews').update({ status }).eq('id', r.id);
    if (error) toast.error(error.message); else { toast.success(status === 'flagged' ? 'Review verborgen' : 'Review gepubliceerd'); void load(); }
  };
  const remove = async (r: ReviewRow) => {
    if (!(await openConfirm({ title: 'Review verwijderen?', description: 'De review verdwijnt definitief. Dit kan niet ongedaan worden gemaakt.', confirmLabel: 'Verwijderen', destructive: true }))) return;
    const { error } = await supabase.from('reviews').delete().eq('id', r.id);
    if (error) toast.error(error.message); else { toast.success('Review verwijderd'); void load(); }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Reviews van {name}</DialogTitle>
          <DialogDescription>Verbergen haalt een review van de site en kan terug. Verwijderen is definitief.</DialogDescription>
        </DialogHeader>
        {!rows && <p className="text-sm text-muted-foreground">Laden…</p>}
        {rows?.length === 0 && <p className="text-sm text-muted-foreground">Nog geen reviews.</p>}
        <div className="space-y-3">
          {rows?.map(r => (
            <div key={r.id} className="space-y-2 rounded-lg border p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 font-semibold"><Star className="h-4 w-4" aria-hidden />{r.rating}</span>
                {r.title && <span className="font-medium">{r.title}</span>}
                <Badge variant={r.status === 'flagged' ? 'outline' : 'secondary'}>{REVIEW_STATUS[r.status] ?? r.status}</Badge>
                <span className="text-muted-foreground">{new Date(r.created_at).toLocaleDateString('nl-NL')}</span>
              </div>
              {!!r.dishes_eaten?.length && <p className="text-muted-foreground">Gegeten: {r.dishes_eaten.join(', ')}</p>}
              {r.body && <p className="whitespace-pre-line">{r.body}</p>}
              <div className="flex flex-wrap gap-2">
                {r.status === 'flagged'
                  ? <Button size="sm" variant="outline" onClick={() => setStatus(r, 'published')}>Weer publiceren</Button>
                  : <Button size="sm" variant="outline" onClick={() => setStatus(r, 'flagged')}>Verbergen</Button>}
                <Button size="sm" variant="destructive" onClick={() => remove(r)}>Verwijderen</Button>
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function EmailDialog({ restaurantId, info, name, onClose, onDone }: { restaurantId: string; info?: ReplyRestaurant; name: string; onClose: () => void; onDone: () => void }) {
  const [ownerEmail, setOwnerEmail] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!info?.owner_id) return;
    void supabase.from('profiles').select('email').eq('id', info.owner_id).maybeSingle().then(({ data }) => setOwnerEmail(data?.email ?? null));
  }, [info?.owner_id]);

  const save = async () => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke('admin-owner-email', { body: { restaurant_id: restaurantId, email } });
    setBusy(false);
    if (error || data?.error) { toast.error(data?.error ?? error?.message); return; }
    const parts = [data.owner_updated && 'inlogadres eigenaar', data.contact_updated && 'contactadres'].filter(Boolean);
    toast.success(parts.length ? `Aangepast: ${parts.join(' en ')}` : 'Niets aangepast: geen eigenaar en geen contactadres gevonden');
    onDone(); onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>E-mailadres van {name}</DialogTitle>
          <DialogDescription>
            Past het inlogadres van de eigenaar aan{info?.owner_id ? '' : ' (dit restaurant is nog niet geclaimd)'} en het adres waar Dishloopr naartoe mailt. De eigenaar logt daarna in met het nieuwe adres.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1 text-sm">
          <p><span className="text-muted-foreground">Inlogadres eigenaar:</span> {info?.owner_id ? (ownerEmail ?? '…') : 'geen eigenaar'}</p>
          <p><span className="text-muted-foreground">Contactadres:</span> {info?.contact_email ?? 'geen'}</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="new-owner-email">Nieuw e-mailadres</Label>
          <Input id="new-owner-email" type="email" autoComplete="off" value={email} onChange={e => setEmail(e.target.value)} />
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Annuleren</Button>
          <Button onClick={save} disabled={busy || !email.includes('@')}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Opslaan</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
