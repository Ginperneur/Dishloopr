import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Check, ChevronLeft, ChevronRight, ClipboardList, Ellipsis, Eye, EyeOff, MapPin, Plus, ScanSearch, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { optimizedImage } from '@/lib/imageUrl';
import { AddRestaurantModal } from './AddRestaurantModal';
import { safeTerm } from './AdminSearch';
import { RESTAURANTS_KEY } from './adminQueues';
import { WebsiteDialog } from './TodayPage';
import { AdminDialog, B, Box, Drill, Grid, Head, Icon, State, Tag, Tick, fmt, pair, useAdmin } from './ui';
import { dest } from './adminRoutes';

const PAGE_SIZE = 50;
const COLUMNS = 'id, name, address, images, is_active, is_featured, is_top_listing, claimed_by_owner_id, website_url, website_status, cities:city_id (name)';

interface Row {
  id: string; name: string; address: string | null; images: string[] | null; is_active: boolean; is_featured: boolean | null;
  is_top_listing: boolean | null; claimed_by_owner_id: string | null; website_url: string | null; website_status: string | null;
  cities: { name: string } | null;
}

// Each filter is a PostgREST condition, so the database filters and only one page travels.
// `excludes` is the opposite filter; `tool` is the screen that fixes what the filter finds.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Q = any; // ponytail: PostgREST builder generics do not survive this chaining; the filters are checked by hand.
export const FILTERS: { id: string; label: string; apply: (q: Q) => Q; excludes?: string; tool?: string }[] = [
  { id: 'zichtbaar', label: 'Zichtbaar', apply: (q) => q.eq('is_active', true), excludes: 'verborgen' },
  { id: 'verborgen', label: 'Verborgen', apply: (q) => q.eq('is_active', false), excludes: 'zichtbaar', tool: 'empty-dishes' },
  { id: 'geclaimd', label: 'Geclaimd', apply: (q) => q.not('claimed_by_owner_id', 'is', null), excludes: 'ongeclaimd' },
  { id: 'ongeclaimd', label: 'Niet geclaimd', apply: (q) => q.is('claimed_by_owner_id', null), excludes: 'geclaimd' },
  { id: 'uitgelicht', label: 'Uitgelicht', apply: (q) => q.eq('is_featured', true) },
  { id: 'geen-website', label: 'Zonder website', apply: (q) => q.is('website_url', null), tool: 'missing-website' },
  { id: 'dode-link', label: 'Dode link', apply: (q) => q.not('website_url', 'is', null).in('website_status', ['broken', 'timeout']), tool: 'link-health' },
  { id: 'geen-coords', label: 'Zonder coördinaten', apply: (q) => q.is('geo_lat', null), tool: 'geocode' },
  { id: 'geen-reservering', label: 'Zonder reserveringslink', apply: (q) => q.is('reservation_url', null), tool: 'reservation-detect' },
  { id: 'nakijken', label: 'Nakijken', apply: (q) => q.eq('needs_manual_review', true), tool: 'manual-review' },
];

/** Live counts of every filter, also used by Datakwaliteit. */
export async function fetchFilterCounts() {
  const head = () => supabase.from('restaurants').select('id', { count: 'exact', head: true }) as Q;
  const [all, cities, ...res] = await Promise.all([
    head(),
    supabase.from('cities').select('id', { count: 'exact', head: true }),
    ...FILTERS.map((f) => f.apply(head())),
  ]);
  const bad = [all, cities, ...res].find((r: { error: unknown }) => r.error);
  if (bad) throw bad.error;
  return {
    all: all.count ?? 0,
    cities: cities.count ?? 0,
    ...Object.fromEntries(FILTERS.map((f, i) => [f.id, (res[i] as { count: number | null }).count ?? 0])),
  } as Record<string, number>;
}
export const FILTER_COUNTS_KEY = [...RESTAURANTS_KEY, 'filter-counts'];

/** Hide or show for good: hidden restaurants do not come back when their menu fills up. */
async function setHidden(ids: string[], hidden: boolean) {
  const { error } = await supabase.rpc('admin_set_restaurants_hidden' as never, { p_ids: ids, p_hidden: hidden } as never);
  if (error) throw error;
}

export function RestaurantsPage() {
  const { go, openRestaurant, changed } = useAdmin();
  const location = useLocation();
  const navigate = useNavigate();
  // Read the URL only while this screen is the open one, so a hidden copy keeps its own state.
  const own = useRef(new URLSearchParams());
  if (location.pathname === '/admin/restaurants') own.current = new URLSearchParams(location.search);
  const params = own.current;
  const q = params.get('q') ?? '';
  const active = (params.get('f') ?? '').split(',').filter((k) => FILTERS.some((f) => f.id === k));
  const city = params.get('city') ?? '';
  const sort = params.get('sort') ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [typed, setTyped] = useState(q);
  const [sel, setSel] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<null | { type: 'row' | 'website'; r: Row } | { type: 'bulk'; hidden?: boolean; review?: boolean; label: string } | { type: 'delete'; r: Row } | { type: 'add' }>(null);

  const patch = (next: Record<string, string | null>, keepPage = false) => {
    const p = new URLSearchParams(params);
    if (!keepPage) p.delete('page');
    for (const [k, v] of Object.entries(next)) { if (v) p.set(k, v); else p.delete(k); }
    const s = p.toString();
    navigate('/admin/restaurants' + (s ? '?' + s : ''), { replace: true });
    setSel([]);
  };

  useEffect(() => {
    if (typed === q) return;
    const t = setTimeout(() => patch({ q: typed || null }), 250);
    return () => clearTimeout(t);
  }, [typed]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setTyped(q); }, [q]);

  const fix = (id: string) => {
    const f = FILTERS.find((x) => x.id === id)!;
    const next = active.includes(id) ? active.filter((k) => k !== id) : active.filter((k) => k !== f.excludes).concat(id);
    patch({ f: next.join(',') || null });
  };

  const list = useQuery({
    queryKey: [...RESTAURANTS_KEY, 'list', q, [...active].sort().join(','), city, sort, page],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      let query: Q = supabase.from('restaurants').select(COLUMNS, { count: 'exact' });
      for (const f of FILTERS) if (active.includes(f.id)) query = f.apply(query);
      if (city) query = query.eq('city_id', city);
      const term = safeTerm(q);
      if (term) query = query.or(`name.ilike.%${term}%,slug.ilike.%${term}%,address.ilike.%${term}%`);
      query = sort === 'naam' || sort === 'name' ? query.order('name') : query.order('created_at', { ascending: false });
      const from = (page - 1) * PAGE_SIZE;
      const { data, count, error } = await query.range(from, from + PAGE_SIZE - 1);
      if (error) throw error;
      return { rows: (data ?? []) as Row[], count: count ?? 0 };
    },
  });
  const counts = useQuery({ queryKey: FILTER_COUNTS_KEY, staleTime: 5 * 60_000, queryFn: fetchFilterCounts });
  const cities = useQuery({
    queryKey: ['admin-cities-list'],
    staleTime: 30 * 60_000,
    queryFn: async () => (await supabase.from('cities').select('id, name').order('name')).data ?? [],
  });

  const rows = list.data?.rows ?? [];
  const total = list.data?.count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(true);
    try { await fn(); toast.success(label); setSel([]); setDialog(null); changed(); }
    catch (e) { toast.error('Mislukt: ' + (e instanceof Error ? e.message : 'onbekende fout')); }
    finally { setBusy(false); }
  };
  const update = (ids: string[], values: Record<string, boolean>, label: string) =>
    run(label, async () => {
      const { error } = await supabase.from('restaurants').update(values as never).in('id', ids);
      if (error) throw error;
    });

  const visible = (r: Row) => (
    <Tag t={r.is_active ? 'green' : 'grey'}>{r.is_active ? <Eye /> : <EyeOff />}{r.is_active ? 'Zichtbaar' : 'Verborgen'}</Tag>
  );
  const clear = () => { setTyped(''); patch({ q: null, city: null, f: null }); };

  return (
    <>
      <Head title="Restaurants" sub={counts.data ? fmt(counts.data.all) + ' restaurants in ' + fmt(counts.data.cities) + ' steden' : ' '}>
        <B i={ScanSearch} onClick={() => go('discovery')}>{dest('discovery')!.name}</B>
        <B i={MapPin} onClick={() => go('bulk-actions')}>Acties per stad</B>
        <B i={Plus} kind="primary" onClick={() => setDialog({ type: 'add' })}>Toevoegen</B>
      </Head>
      {list.isError ? (
        <State v="fout" retry={() => list.refetch()} />
      ) : list.isLoading ? (
        <State v="laden" />
      ) : (
        <Box cls="list">
          <div className="p-4">
            <div className="toolsrow">
              <label className="insearch">
                <Search size={17} />
                <input aria-label="Zoek restaurant" value={typed} placeholder="Zoek op naam of adres" onChange={(e) => setTyped(e.target.value)} />
              </label>
              <select aria-label="Stad" value={city} onChange={(e) => patch({ city: e.target.value || null })}>
                <option value="">Alle steden</option>
                {(cities.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select aria-label="Sortering" value={sort === 'name' ? 'naam' : sort} onChange={(e) => patch({ sort: e.target.value || null })}>
                <option value="">Nieuwste eerst</option>
                <option value="naam">Naam A tot Z</option>
              </select>
            </div>
            <div className="filterline">
              {FILTERS.map((f) => (
                <button type="button" key={f.id} aria-pressed={active.includes(f.id)} onClick={() => fix(f.id)}>
                  {active.includes(f.id) && <Check size={14} />}
                  {f.label} {counts.data && <b>{fmt(counts.data[f.id])}</b>}
                </button>
              ))}
              {active.length || city || q ? (
                <button type="button" onClick={clear}>Wis filters <X size={14} /></button>
              ) : null}
            </div>
            {active.map((id) => FILTERS.find((f) => f.id === id)!).filter((f) => f.tool).map((f) => (
              <div key={f.id} className="mt-3"><Drill to={f.tool!}>{dest(f.tool!)!.name}</Drill></div>
            ))}
          </div>
          {sel.length > 0 && (
            <div className="bulk">
              <b>{sel.length} geselecteerd</b>
              <B i={Eye} onClick={() => setDialog({ type: 'bulk', hidden: false, label: 'Zichtbaar maken' })}>Zichtbaar maken</B>
              <B i={EyeOff} onClick={() => setDialog({ type: 'bulk', hidden: true, label: 'Verbergen' })}>Verbergen</B>
              <B i={ClipboardList} onClick={() => setDialog({ type: 'bulk', review: true, label: 'Nakijken' })}>Nakijken</B>
              <Icon label="Selectie wissen" i={X} onClick={() => setSel([])} />
            </div>
          )}
          {!rows.length ? (
            <State v="leeg" retry={clear} />
          ) : (
            <>
              <Grid
                columns={[
                  <Tick key="t" label="Selecteer deze pagina" checked={rows.length > 0 && rows.every((r) => sel.includes(r.id))}
                    onChange={() => setSel(sel.length ? [] : rows.map((r) => r.id))} />,
                  'Restaurant', 'Status', 'Eigenaar', 'Zichtbaarheid', 'Website', 'Acties',
                ]}
                rows={rows.map((r) => [
                  <Tick key="t" label={'Selecteer ' + r.name} checked={sel.includes(r.id)} onChange={() => setSel(sel.includes(r.id) ? sel.filter((i) => i !== r.id) : [...sel, r.id])} />,
                  <button key="p" type="button" className="place" onClick={() => openRestaurant(r.id)}>
                    {r.images?.[0] ? <img alt="" width={40} height={40} src={optimizedImage(r.images[0], { width: 80 })} /> : <span className="noimg" aria-hidden="true" />}
                    {pair(r.name, r.cities?.name)}
                  </button>,
                  visible(r),
                  r.claimed_by_owner_id ? 'Geclaimd' : <span className="muted">Niet geclaimd</span>,
                  r.is_top_listing || r.is_featured ? (
                    <div className="flex flex-wrap gap-1">
                      {r.is_featured && <Tag t="orange">Uitgelicht</Tag>}
                      {r.is_top_listing && <Tag t="blue">Topplek</Tag>}
                    </div>
                  ) : 'Standaard',
                  r.website_url ? (
                    ['broken', 'timeout'].includes(r.website_status ?? '')
                      ? <button type="button" className="bad link" onClick={() => go('link-health')}>Dode link</button>
                      : <span className="flex items-center gap-1 good"><Check size={16} />Aanwezig</span>
                  ) : (
                    <button type="button" className="link" onClick={() => setDialog({ type: 'website', r })}>Aanvullen <Plus size={14} /></button>
                  ),
                  <Icon key="a" i={Ellipsis} label={'Acties voor ' + r.name} onClick={() => setDialog({ type: 'row', r })} />,
                ])}
              />
              <div className="foot justify-between">
                <span>{fmt((page - 1) * PAGE_SIZE + 1)} t/m {fmt((page - 1) * PAGE_SIZE + rows.length)} van {fmt(total)}</span>
                <div className="flex items-center gap-2">
                  <Icon label="Vorige pagina" i={ChevronLeft} disabled={page <= 1} onClick={() => patch({ page: String(page - 1) }, true)} />
                  {page} van {fmt(pages)}
                  <Icon label="Volgende pagina" i={ChevronRight} disabled={page >= pages} onClick={() => patch({ page: String(page + 1) }, true)} />
                </div>
              </div>
            </>
          )}
        </Box>
      )}

      <AdminDialog open={dialog?.type === 'row'} onOpenChange={(o) => !o && setDialog(null)} title={dialog?.type === 'row' ? dialog.r.name : ''}>
        {dialog?.type === 'row' && (
          <div className="stack">
            <B onClick={() => openRestaurant(dialog.r.id)}>Restaurant openen</B>
            <B disabled={busy} onClick={() => update([dialog.r.id], { is_featured: !dialog.r.is_featured }, dialog.r.name + ' bijgewerkt')}>Uitgelicht {dialog.r.is_featured ? 'uitzetten' : 'aanzetten'}</B>
            <B disabled={busy} onClick={() => update([dialog.r.id], { is_top_listing: !dialog.r.is_top_listing }, dialog.r.name + ' bijgewerkt')}>Topplek {dialog.r.is_top_listing ? 'uitzetten' : 'aanzetten'}</B>
            <B kind="danger" onClick={() => setDialog({ type: 'delete', r: dialog.r })}>Verwijderen</B>
          </div>
        )}
      </AdminDialog>
      <AdminDialog open={dialog?.type === 'delete'} onOpenChange={(o) => !o && setDialog(null)} title="Restaurant verwijderen">
        {dialog?.type === 'delete' && (
          <>
            <p>{dialog.r.name} verwijderen met alle gekoppelde gegevens? Dit is niet terug te draaien. Verbergen is meestal genoeg.</p>
            <div className="actions">
              <B onClick={() => setDialog(null)}>Annuleren</B>
              <B kind="danger" disabled={busy} onClick={() => run('Restaurant verwijderd', async () => {
                const { error } = await supabase.from('restaurants').delete().eq('id', dialog.r.id);
                if (error) throw error;
              })}>Verwijderen</B>
            </div>
          </>
        )}
      </AdminDialog>
      <AdminDialog open={dialog?.type === 'bulk'} onOpenChange={(o) => !o && setDialog(null)} title={dialog?.type === 'bulk' ? dialog.label : ''}>
        {dialog?.type === 'bulk' && (
          <>
            <p>{sel.length} restaurants aanpassen?</p>
            <div className="actions">
              <B onClick={() => setDialog(null)}>Annuleren</B>
              <B kind="primary" disabled={busy} onClick={() => dialog.review
                ? update(sel, { needs_manual_review: true }, 'Selectie bijgewerkt')
                : run('Selectie bijgewerkt', () => setHidden(sel, !!dialog.hidden))}>{dialog.label}</B>
            </div>
          </>
        )}
      </AdminDialog>
      <WebsiteDialog open={dialog?.type === 'website'} onOpenChange={(o) => !o && setDialog(null)} restaurantId={dialog?.type === 'website' ? dialog.r.id : undefined} />
      {dialog?.type === 'add' && <AddRestaurantModal open onOpenChange={(o: boolean) => !o && setDialog(null)} onSuccess={changed} />}
    </>
  );
}
