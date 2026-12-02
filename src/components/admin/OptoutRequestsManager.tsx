import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { openConfirm } from '@/components/ui/confirm-dialog';
import { QUEUE_SNAPSHOT_KEY, ageLabel, workingDaysSince } from './adminQueues';

type Req = {
  id: string; restaurant_id: string | null; restaurant_naam: string | null; website: string | null; email: string | null;
  naam_aanvrager: string | null; soort: string | null; toelichting: string | null;
  status: string | null; admin_notitie: string | null; created_at: string; afgehandeld_op: string | null;
  restaurants: { name: string; slug: string; is_active: boolean } | null;
};

// What each request type asks of the admin. Mail stops by itself: any opt-out request removes the
// restaurant from outreach_targets and admin_claim_followup, so 'geen_mail' only needs a check.
const SOORT: Record<string, { label: string; todo: string }> = {
  geen_mail: { label: 'Geen mail meer', todo: 'Outreach-mails en herinneringen zijn al automatisch gestopt. Controleer de toelichting en sluit af.' },
  verwijderen: { label: 'Verwijderen', todo: 'Verberg het restaurant. Het blijft verborgen, ook als er later gerechten bijkomen.' },
  gegevens_aanpassen: { label: 'Gegevens aanpassen', todo: 'Lees de toelichting, pas de gegevens aan in het restaurant en sluit af.' },
};
const OPEN = (s: string | null) => !s || s === 'nieuw' || s === 'in_behandeling';
const STATUS_LABEL: Record<string, string> = { nieuw: 'Nieuw', in_behandeling: 'In behandeling', afgehandeld: 'Afgehandeld', afgewezen: 'Afgewezen' };

interface Props { onOpenRestaurant?: (restaurant: unknown) => void }

export function OptoutRequestsManager({ onOpenRestaurant }: Props) {
  const queryClient = useQueryClient();
  const [rows, setRows] = useState<Req[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [view, setView] = useState<'open' | 'closed'>('open');
  const [busy, setBusy] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const { data, error } = await supabase.from('restaurant_optout_requests')
      .select('*, restaurants(name, slug, is_active)')
      .order('created_at', { ascending: false }).limit(500);
    if (error) toast.error('Laden mislukt'); else setRows(data as unknown as Req[]);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const done = (msg: string) => {
    toast.success(msg);
    queryClient.invalidateQueries({ queryKey: QUEUE_SNAPSHOT_KEY });
    load();
  };

  const setStatus = async (r: Req, status: string) => {
    setBusy(r.id);
    const closed = status === 'afgehandeld' || status === 'afgewezen';
    const { error } = await supabase.from('restaurant_optout_requests')
      .update({ status, afgehandeld_op: closed ? new Date().toISOString() : null }).eq('id', r.id);
    setBusy(null);
    if (error) toast.error('Opslaan mislukt'); else done(STATUS_LABEL[status]);
  };

  const removeRestaurant = async (r: Req) => {
    const name = r.restaurants?.name ?? r.restaurant_naam;
    const ok = await openConfirm({
      title: `${name} verbergen?`,
      description: 'Het restaurant verdwijnt van Dishloopr en komt niet automatisch terug. Het verzoek wordt afgehandeld.',
      confirmLabel: 'Verbergen', destructive: true,
    });
    if (!ok) return;
    setBusy(r.id);
    const { error } = await supabase.rpc('admin_remove_restaurant_on_request' as never, { p_request_id: r.id } as never);
    setBusy(null);
    if (error) toast.error(`Verbergen mislukt: ${error.message}`); else done(`${name} is verborgen`);
  };

  const openRestaurant = async (id: string) => {
    const { data, error } = await supabase.from('restaurants').select('*, cities:city_id (name)').eq('id', id).maybeSingle();
    if (error || !data) toast.error('Restaurant niet gevonden'); else onOpenRestaurant?.(data);
  };

  const saveNote = async (r: Req) => {
    const { error } = await supabase.from('restaurant_optout_requests').update({ admin_notitie: notes[r.id] ?? r.admin_notitie }).eq('id', r.id);
    if (error) toast.error('Opslaan mislukt'); else done('Notitie opgeslagen');
  };

  if (loading) return <p className="text-muted-foreground">Laden…</p>;
  const open = rows.filter(r => OPEN(r.status));
  const list = view === 'open' ? open : rows.filter(r => !OPEN(r.status));

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Button size="sm" variant={view === 'open' ? 'default' : 'outline'} onClick={() => setView('open')}>Te doen ({open.length})</Button>
        <Button size="sm" variant={view === 'closed' ? 'default' : 'outline'} onClick={() => setView('closed')}>Afgehandeld ({rows.length - open.length})</Button>
      </div>

      {!list.length && <p className="text-muted-foreground">{view === 'open' ? 'Niets te doen. Alle afmeldingen zijn afgehandeld.' : 'Nog niets afgehandeld.'}</p>}

      {list.map(r => {
        const type = SOORT[r.soort ?? ''];
        const name = r.restaurants?.name ?? r.restaurant_naam;
        const late = OPEN(r.status) && workingDaysSince(r.created_at) > 2;
        const isBusy = busy === r.id;
        return (
          <div key={r.id} className={`rounded-lg border p-4 space-y-3 ${late ? 'border-destructive/60' : 'border-border'}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="font-semibold">
                  {name} <Badge variant={r.soort === 'verwijderen' ? 'destructive' : 'secondary'} className="ml-1">{type?.label ?? r.soort}</Badge>
                  {r.restaurants && !r.restaurants.is_active && <Badge variant="outline" className="ml-1">Verborgen</Badge>}
                </div>
                <p className="text-sm text-muted-foreground">
                  {r.naam_aanvrager} · {r.email}{r.website ? ` · ${r.website}` : ''} · {ageLabel(r.created_at) === 'vandaag' ? 'vandaag' : `${ageLabel(r.created_at)} geleden`}
                </p>
              </div>
              <Badge variant="outline">{STATUS_LABEL[r.status ?? 'nieuw'] ?? r.status}</Badge>
            </div>

            {r.toelichting && <p className="text-sm whitespace-pre-line rounded-md bg-muted/50 p-2">{r.toelichting}</p>}

            {OPEN(r.status) && type && <p className="text-sm"><span className="font-medium">Wat te doen: </span>{type.todo}</p>}
            {OPEN(r.status) && !r.restaurant_id && (
              <p className="text-sm text-amber-700 dark:text-amber-400">
                Niet aan een restaurant gekoppeld (aanvrager kwam niet via een maillink). Zoek het restaurant met Cmd+K en pas het daar aan.
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              {OPEN(r.status) && r.soort === 'verwijderen' && (
                <Button size="sm" variant="destructive" disabled={isBusy || !r.restaurant_id} onClick={() => removeRestaurant(r)}>Verbergen en afhandelen</Button>
              )}
              {OPEN(r.status) && r.soort !== 'verwijderen' && (
                <Button size="sm" disabled={isBusy} onClick={() => setStatus(r, 'afgehandeld')}>Afhandelen</Button>
              )}
              {r.restaurant_id && onOpenRestaurant && (
                <Button size="sm" variant="outline" onClick={() => openRestaurant(r.restaurant_id!)}>Restaurant bewerken</Button>
              )}
              {r.restaurants?.slug && (
                <Button size="sm" variant="outline" asChild><a href={`/restaurant/${r.restaurants.slug}`} target="_blank" rel="noreferrer">Bekijk pagina</a></Button>
              )}
              {r.email && (
                <Button size="sm" variant="outline" asChild>
                  <a href={`mailto:${r.email}?subject=${encodeURIComponent(`Je verzoek over ${name} op Dishloopr`)}`}>Mail aanvrager</a>
                </Button>
              )}
              {OPEN(r.status)
                ? <Button size="sm" variant="ghost" disabled={isBusy} onClick={() => setStatus(r, 'afgewezen')}>Afwijzen</Button>
                : <Button size="sm" variant="ghost" disabled={isBusy} onClick={() => setStatus(r, 'nieuw')}>Heropenen</Button>}
            </div>

            <div className="flex gap-2">
              <Textarea rows={2} placeholder="Notitie (alleen voor admins)" value={notes[r.id] ?? r.admin_notitie ?? ''} onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} />
              <Button variant="outline" size="sm" onClick={() => saveNote(r)}>Opslaan</Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
