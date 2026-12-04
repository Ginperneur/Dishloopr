import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronLeft, ChevronRight, Search, Sparkles, Trash2, TrendingUp, ArrowRight, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { openConfirm } from '@/components/ui/confirm-dialog';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { AddRestaurantModal } from './AddRestaurantModal';
import { safeTerm } from './AdminSearch';
import { QUEUE_SNAPSHOT_KEY, RESTAURANTS_KEY } from './adminQueues';
import type { SectionContext } from './adminSections';

const PAGE_SIZE = 50;

const COLUMNS = 'id, name, slug, rating, is_active, is_featured, is_top_listing, claimed_by_owner_id, needs_manual_review, created_at, cities:city_id (name)';

interface Row {
  id: string; name: string; slug: string; rating: number | null; is_active: boolean; is_featured: boolean | null;
  is_top_listing: boolean | null; claimed_by_owner_id: string | null; needs_manual_review: boolean | null;
  cities: { name: string } | null;
}

// Each filter is a PostgREST condition, so the database does the filtering and only one page travels.
// `tool` points at the screen that fixes what the filter finds.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Q = any; // ponytail: PostgREST builder generics do not survive this chaining; the filters are checked by hand.
const FILTERS: { id: string; label: string; apply: (q: Q) => Q; excludes?: string; tool?: { id: string; label: string } }[] = [
  { id: 'zichtbaar', label: 'Zichtbaar', apply: (q) => q.eq('is_active', true), excludes: 'verborgen' },
  { id: 'verborgen', label: 'Verborgen', apply: (q) => q.eq('is_active', false), excludes: 'zichtbaar', tool: { id: 'empty-dishes', label: 'Menu aanvullen' } },
  { id: 'geclaimd', label: 'Geclaimd', apply: (q) => q.not('claimed_by_owner_id', 'is', null), excludes: 'ongeclaimd' },
  { id: 'ongeclaimd', label: 'Niet geclaimd', apply: (q) => q.is('claimed_by_owner_id', null), excludes: 'geclaimd' },
  { id: 'uitgelicht', label: 'Uitgelicht', apply: (q) => q.eq('is_featured', true) },
  { id: 'geen-website', label: 'Zonder website', apply: (q) => q.is('website_url', null), tool: { id: 'missing-website', label: 'Website aanvullen' } },
  { id: 'dode-link', label: 'Dode link', apply: (q) => q.in('website_status', ['broken', 'timeout']), tool: { id: 'link-health', label: 'Dode links' } },
  { id: 'geen-coords', label: 'Zonder coördinaten', apply: (q) => q.is('geo_lat', null), tool: { id: 'geocode', label: 'Coördinaten' } },
  { id: 'geen-reservering', label: 'Zonder reserveerlink', apply: (q) => q.is('reservation_url', null), tool: { id: 'reservation-detect', label: 'Reserveringslinks' } },
  { id: 'nakijken', label: 'Nakijken', apply: (q) => q.eq('needs_manual_review', true), tool: { id: 'manual-review', label: 'Handmatig nakijken' } },
];

/** URL params, but only while this screen is the open one, so a hidden copy keeps its own state. */
function useOwnParams(section: string) {
  const [params, setParams] = useSearchParams();
  const ref = useRef(params);
  if ((params.get('section') ?? 'today') === section) ref.current = params;
  return [ref.current, setParams] as const;
}

/** Hide or show restaurants for good: hidden ones do not come back when their menu fills up. */
async function setRestaurantsHidden(ids: string[], hidden: boolean) {
  const { error } = await supabase.rpc('admin_set_restaurants_hidden' as never, { p_ids: ids, p_hidden: hidden } as never);
  if (error) throw error;
}

export function RestaurantsList({ ctx }: { ctx: SectionContext }) {
  const queryClient = useQueryClient();
  const [params, setParams] = useOwnParams('restaurants');
  const q = params.get('q') ?? '';
  const active = new Set((params.get('f') ?? '').split(',').filter(Boolean));
  const city = params.get('city') ?? 'all';
  const sort = params.get('sort') ?? 'new';
  const page = Math.max(1, Number(params.get('page') ?? 1));
  const [typed, setTyped] = useState(q);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  const patch = (next: Record<string, string | null>, resetPage = true) => {
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      p.set('section', 'restaurants');
      if (resetPage) p.delete('page');
      for (const [k, v] of Object.entries(next)) { if (v) p.set(k, v); else p.delete(k); }
      return p;
    }, { replace: true });
    setSelected(new Set());
  };

  // Search after a short pause in typing.
  useEffect(() => {
    if (typed === q) return;
    const t = setTimeout(() => patch({ q: typed || null }), 250);
    return () => clearTimeout(t);
  }, [typed]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleFilter = (id: string) => {
    const next = new Set(active);
    const f = FILTERS.find((x) => x.id === id);
    if (next.has(id)) next.delete(id); else { next.add(id); if (f?.excludes) next.delete(f.excludes); }
    patch({ f: [...next].join(',') || null });
  };

  const listKey = [...RESTAURANTS_KEY, 'list', q, [...active].sort().join(','), city, sort, page];
  const { data, isFetching, isLoading } = useQuery({
    queryKey: listKey,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      let query: Q = supabase.from('restaurants').select(COLUMNS, { count: 'exact' });
      for (const f of FILTERS) if (active.has(f.id)) query = f.apply(query);
      if (city !== 'all') query = query.eq('city_id', city);
      const term = safeTerm(q);
      if (term) query = query.or(`name.ilike.%${term}%,slug.ilike.%${term}%,address.ilike.%${term}%`);
      query = sort === 'name' ? query.order('name') : query.order('created_at', { ascending: false });
      const from = (page - 1) * PAGE_SIZE;
      const { data, count, error } = await query.range(from, from + PAGE_SIZE - 1);
      if (error) throw error;
      return { rows: (data ?? []) as Row[], count: count ?? 0 };
    },
  });

  const { data: counts } = useQuery({
    queryKey: [...RESTAURANTS_KEY, 'filter-counts'],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const res = await Promise.all(FILTERS.map((f) =>
        f.apply(supabase.from('restaurants').select('id', { count: 'exact', head: true }) as Q)));
      return Object.fromEntries(FILTERS.map((f, i) => [f.id, (res[i] as { count: number | null }).count ?? 0]));
    },
  });

  const { data: cities } = useQuery({
    queryKey: ['admin-cities-list'],
    staleTime: 30 * 60_000,
    queryFn: async () => (await supabase.from('cities').select('id, name').order('name')).data ?? [],
  });

  const rows = data?.rows ?? [];
  const total = data?.count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const changed = () => {
    queryClient.invalidateQueries({ queryKey: RESTAURANTS_KEY });
    queryClient.invalidateQueries({ queryKey: QUEUE_SNAPSHOT_KEY });
  };

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(true);
    try { await fn(); toast.success(label); setSelected(new Set()); changed(); }
    catch (e) { toast.error(`Mislukt: ${e instanceof Error ? e.message : 'onbekende fout'}`); }
    finally { setBusy(false); }
  };

  const update = (ids: string[], patchRow: Record<string, boolean>, label: string) =>
    run(label, async () => {
      const { error } = await supabase.from('restaurants').update(patchRow as never).in('id', ids);
      if (error) throw error;
    });

  const setHidden = (ids: string[], hidden: boolean) =>
    run(hidden ? `${ids.length} verborgen` : `${ids.length} zichtbaar gemaakt`, () => setRestaurantsHidden(ids, hidden));

  const remove = async (r: Row) => {
    const ok = await openConfirm({
      title: `${r.name} verwijderen?`,
      description: 'Dit verwijdert het restaurant met alle gekoppelde gegevens en is niet terug te draaien. Verbergen is meestal genoeg.',
      confirmLabel: 'Verwijderen', destructive: true,
    });
    if (!ok) return;
    run('Restaurant verwijderd', async () => {
      const { error } = await supabase.from('restaurants').delete().eq('id', r.id);
      if (error) throw error;
    });
  };

  const open = async (id: string) => {
    const { data, error } = await supabase.from('restaurants').select('*, cities:city_id (name)').eq('id', id).maybeSingle();
    if (error || !data) toast.error('Restaurant niet gevonden'); else ctx.onOpenRestaurant(data);
  };

  const allOnPage = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const ids = [...selected];
  const tools = FILTERS.filter((f) => active.has(f.id) && f.tool);

  return (
    <Card>
      <CardHeader className="space-y-3 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Naam, slug of adres" value={typed} onChange={(e) => setTyped(e.target.value)} className="h-9 pl-9" aria-label="Zoek restaurants" />
          </div>
          <Select value={city} onValueChange={(v) => patch({ city: v === 'all' ? null : v })}>
            <SelectTrigger className="h-9 w-40" aria-label="Stad"><SelectValue placeholder="Stad" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Alle steden</SelectItem>
              {(cities ?? []).map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={(v) => patch({ sort: v === 'new' ? null : v })}>
            <SelectTrigger className="h-9 w-36" aria-label="Sorteren"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="new">Nieuwste eerst</SelectItem>
              <SelectItem value="name">Op naam</SelectItem>
            </SelectContent>
          </Select>
          <AddRestaurantModal onSuccess={changed} />
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filters">
          {FILTERS.map((f) => {
            const on = active.has(f.id);
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggleFilter(f.id)}
                className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs transition-colors ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-border/60 bg-card text-muted-foreground hover:bg-muted/50 hover:text-foreground'}`}
              >
                {f.label}
                {counts && <span className="tabular-nums opacity-70">{counts[f.id].toLocaleString('nl-NL')}</span>}
              </button>
            );
          })}
          {(active.size > 0 || q || city !== 'all') && (
            <button type="button" onClick={() => { setTyped(''); patch({ f: null, q: null, city: null }); }} className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground">
              Wissen
            </button>
          )}
        </div>

        {tools.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            Oplossen met:
            {tools.map((f) => (
              <Button key={f.id} size="sm" variant="outline" className="h-7 text-xs" onClick={() => ctx.onNavigate(f.tool!.id)}>
                {f.tool!.label} <ArrowRight className="ml-1 h-3 w-3" />
              </Button>
            ))}
          </div>
        )}

        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-md bg-muted/60 px-3 py-2 text-sm">
            <span className="font-medium">{selected.size} geselecteerd</span>
            <span className="flex-1" />
            <Button size="sm" variant="outline" disabled={busy} onClick={() => setHidden(ids, false)}>Zichtbaar maken</Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => setHidden(ids, true)}>Verbergen</Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => update(ids, { needs_manual_review: true }, 'Gemarkeerd om na te kijken')}>Nakijken</Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => setSelected(new Set())}>Wissen</Button>
          </div>
        )}
      </CardHeader>

      <CardContent>
        <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
          {total.toLocaleString('nl-NL')} restaurants
          {isFetching && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-label="Laden" />}
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8">
                  <Checkbox
                    aria-label="Selecteer alles op deze pagina"
                    checked={allOnPage}
                    onCheckedChange={() => setSelected(allOnPage ? new Set() : new Set(rows.map((r) => r.id)))}
                  />
                </TableHead>
                <TableHead>Naam</TableHead>
                <TableHead>Stad</TableHead>
                <TableHead className="text-center">Rating</TableHead>
                <TableHead className="text-center">Status</TableHead>
                <TableHead className="text-center">Uitgelicht</TableHead>
                <TableHead className="text-center">Top</TableHead>
                <TableHead className="text-right">Verwijderen</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                [...Array(6)].map((_, i) => (
                  <TableRow key={i}><TableCell colSpan={8}><div className="h-8 animate-pulse rounded bg-muted" /></TableCell></TableRow>
                ))
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={8} className="py-8 text-center text-muted-foreground">Geen restaurants met deze filters.</TableCell></TableRow>
              ) : rows.map((r) => (
                <TableRow key={r.id} className="cursor-pointer hover:bg-muted/50" onClick={() => open(r.id)}>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      aria-label={`Selecteer ${r.name}`}
                      checked={selected.has(r.id)}
                      onCheckedChange={() => setSelected((prev) => { const n = new Set(prev); if (n.has(r.id)) n.delete(r.id); else n.add(r.id); return n; })}
                    />
                  </TableCell>
                  <TableCell className="font-medium">
                    <span className="flex items-center gap-2">
                      {r.name}
                      {r.claimed_by_owner_id && <Badge variant="outline" className="px-1 text-[10px]" title="Geclaimd"><Check className="h-3 w-3" /></Badge>}
                      {r.needs_manual_review && <Badge variant="secondary" className="text-[10px]">nakijken</Badge>}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{r.cities?.name || '-'}</TableCell>
                  <TableCell className="text-center">{r.rating != null ? Number(r.rating).toFixed(1) : '-'}</TableCell>
                  <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                    <button type="button" disabled={busy} onClick={() => setHidden([r.id], r.is_active)} aria-label={r.is_active ? `${r.name} verbergen` : `${r.name} zichtbaar maken`}>
                      <Badge variant={r.is_active ? 'default' : 'secondary'}>{r.is_active ? 'Zichtbaar' : 'Verborgen'}</Badge>
                    </button>
                  </TableCell>
                  <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                    <Button variant={r.is_featured ? 'default' : 'ghost'} size="sm" className="h-7 w-7 p-0" disabled={busy} aria-label="Uitgelicht aan of uit" onClick={() => update([r.id], { is_featured: !r.is_featured }, 'Bijgewerkt')}>
                      <Sparkles className={`h-4 w-4 ${r.is_featured ? '' : 'text-muted-foreground'}`} />
                    </Button>
                  </TableCell>
                  <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                    <Button variant={r.is_top_listing ? 'default' : 'ghost'} size="sm" className="h-7 w-7 p-0" disabled={busy} aria-label="Toplisting aan of uit" onClick={() => update([r.id], { is_top_listing: !r.is_top_listing }, 'Bijgewerkt')}>
                      <TrendingUp className={`h-4 w-4 ${r.is_top_listing ? '' : 'text-muted-foreground'}`} />
                    </Button>
                  </TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" disabled={busy} aria-label={`${r.name} verwijderen`} onClick={() => remove(r)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {pages > 1 && (
          <div className="mt-4 flex items-center justify-between border-t pt-4">
            <p className="text-sm text-muted-foreground">Pagina {page} van {pages.toLocaleString('nl-NL')}</p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" aria-label="Vorige pagina" disabled={page <= 1} onClick={() => patch({ page: String(page - 1) }, false)}><ChevronLeft className="h-4 w-4" /></Button>
              <Button variant="outline" size="sm" aria-label="Volgende pagina" disabled={page >= pages} onClick={() => patch({ page: String(page + 1) }, false)}><ChevronRight className="h-4 w-4" /></Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
