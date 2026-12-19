// "Bekend om" and "Voorgesteld gerecht" boxes of the owner mockup on real restaurant_dishes rows.
// One dish free, five with Pro (trigger enforce_signature_dish_limit). With one dish a second star
// swaps after confirmation; Pro at five removes a star first.
import { useState } from 'react';
import { ArrowRight, Check, Star } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useRestaurantDishes } from '@/hooks/useRestaurantDishes';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { B, Box, Tag } from './ui';

export function BekendOm({ restaurantId, isPro, onMore }: { restaurantId: string; isPro: boolean; onMore: () => void }) {
  const { dishes, verifyDish, rejectDish, refetch, loading } = useRestaurantDishes({ restaurantId });
  const [swap, setSwap] = useState<{ id: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const confirmed = dishes.filter(d => (d.status === 'verified_by_owner' || d.status === 'approved_by_admin') && d.dish?.name);
  const suggested = dishes.filter(d => d.status === 'suggested' && d.dish?.name);
  const starred = confirmed.filter(d => (d as { is_signature?: boolean }).is_signature);
  const limit = isPro ? 5 : 1;

  const set = async (id: string, on: boolean) => {
    setBusy(true);
    if (on && limit === 1 && starred.length) {
      const { error } = await supabase.from('restaurant_dishes').update({ is_signature: false }).eq('restaurant_id', restaurantId).eq('is_signature', true);
      if (error) { setBusy(false); toast.error('Je keuze is niet opgeslagen. Probeer het opnieuw.'); return; }
    }
    const { error } = await supabase.from('restaurant_dishes').update({ is_signature: on }).eq('id', id);
    setBusy(false);
    setSwap(null);
    if (error) {
      const max = /signature_limit:(\d+)/.exec(error.message)?.[1];
      toast.error(max ? `Je kunt ${max === '1' ? 'één gerecht' : `${max} gerechten`} kiezen. Haal eerst een ster weg.` : 'Je keuze is niet opgeslagen. Probeer het opnieuw.');
      refetch();
      return;
    }
    const name = confirmed.find(d => d.id === id)?.dish?.name;
    toast.success(!on ? 'Keuze verwijderd' : swap ? 'Gerecht vervangen' : `${name} staat nu onder Bekend om`);
    refetch();
  };
  const star = (id: string, name: string, on: boolean) => {
    if (on) return set(id, false);
    if (starred.length >= limit) {
      if (limit === 1) return setSwap({ id, name });
      return toast.info(`Je hebt al ${limit} gerechten onder Bekend om. Haal eerst een ster weg.`);
    }
    return set(id, true);
  };

  return (
    <>
      <Box title="Bekend om" extra={<Tag t="warm"><Star />{starred.length} van {limit}</Tag>}>
        <div className="inner">
          <p>{limit === 1 ? 'Tik op de ster bij het gerecht waarvoor gasten bij je komen.' : `Tik op de ster bij de gerechten waarvoor gasten bij je komen, tot ${limit}.`}</p>
          {loading ? <p role="status">Gerechten laden</p> : confirmed.length === 0 ? (
            <p>Nog geen bevestigde gerechten. Voeg je menu toe of bevestig een voorgesteld gerecht.</p>
          ) : (
            confirmed.map(d => {
              const on = !!(d as { is_signature?: boolean }).is_signature;
              const name = d.dish!.name;
              return (
                <button key={d.id} type="button" className={'dish ' + (on ? 'chosen' : '')} aria-pressed={on}
                  aria-label={'Bekend om · ' + name} disabled={busy} onClick={() => star(d.id, name, on)}>
                  <Star fill={on ? 'currentColor' : 'none'} />
                  <b>{name}</b>
                  {on && <Tag t="warm">Bekend om</Tag>}
                </button>
              );
            })
          )}
          {!isPro && <button className="link" type="button" onClick={onMore}>Meer zichtbaarheid met Pro<ArrowRight size={15} /></button>}
        </div>
      </Box>
      {suggested.length > 0 && (
        <Box title="Voorgesteld gerecht" extra={suggested.length > 1 ? <Tag t="ochre">{suggested.length} voorgesteld</Tag> : undefined}>
          <div className="inner">
            <b>{suggested[0].dish!.name}</b>
            <p>Staat dit gerecht op je menukaart?</p>
            <div className="actions mt">
              <B i={Check} disabled={busy} onClick={async () => {
                setBusy(true);
                const ok = await verifyDish(suggested[0].id);
                setBusy(false);
                if (ok) toast.success(`${suggested[0].dish!.name} staat op je menu`); else toast.error('Bevestigen is niet gelukt.');
              }}>Bevestigen</B>
              <B kind="plain" disabled={busy} onClick={async () => {
                setBusy(true);
                const ok = await rejectDish(suggested[0].id, 'Staat niet op de menukaart');
                setBusy(false);
                if (ok) toast.success('Gerecht afgewezen'); else toast.error('Afwijzen is niet gelukt.');
              }}>Afwijzen</B>
            </div>
          </div>
        </Box>
      )}
      <Dialog open={!!swap} onOpenChange={v => !v && setSwap(null)}>
        <DialogContent aria-describedby={undefined} className="eig panel wissel">
          <DialogTitle className="ptitle">Vervang je gerecht</DialogTitle>
          <div className="stack">
            <p>Je kunt één gerecht kiezen. Wil je {starred[0]?.dish?.name} vervangen door {swap?.name}?</p>
            <B kind="primary" disabled={busy} onClick={() => swap && set(swap.id, true)}>Vervangen</B>
            {!isPro && <button className="link" type="button" onClick={() => { setSwap(null); onMore(); }}>Meer met Owner Pro<ArrowRight size={15} /></button>}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
