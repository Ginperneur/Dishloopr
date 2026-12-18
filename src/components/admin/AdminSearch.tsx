import { useEffect, useMemo, useState } from 'react';
import { FolderOpen, Store, UserRound } from 'lucide-react';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { ADMIN_DESTS } from './adminRoutes';
import { AdminDialog, useAdmin } from './ui';

interface Hit { id: string; title: string; sub: string }

/** Strip characters that have meaning in a PostgREST `or` filter. */
export const safeTerm = (q: string) => q.replace(/[%,()*\\]/g, ' ').trim();

/**
 * Admin-wide search (Cmd/Ctrl+K): restaurants by name or address, users by name or email, and
 * admin pages by name. Results come from the server, so nothing needs to be preloaded.
 * The shell owns the shortcut, so this dialog and "Alle functies" never stack.
 */
export function AdminSearch({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { go, openRestaurant, openUser } = useAdmin();
  const [query, setQuery] = useState('');
  const [restaurants, setRestaurants] = useState<Hit[]>([]);
  const [users, setUsers] = useState<Hit[]>([]);

  useEffect(() => {
    const term = safeTerm(query);
    if (term.length < 2) { setRestaurants([]); setUsers([]); return; }
    let cancelled = false;
    const t = setTimeout(async () => {
      const [r, u] = await Promise.all([
        supabase.from('restaurants').select('id, name, address, is_active')
          .or(`name.ilike.%${term}%,address.ilike.%${term}%`).order('name').limit(8),
        supabase.from('profiles').select('id, name, email')
          .or(`name.ilike.%${term}%,email.ilike.%${term}%`).limit(5),
      ]);
      if (cancelled) return;
      if (r.error || u.error) toast.error('Zoeken mislukt');
      setRestaurants((r.data || []).map((x) => ({
        id: x.id, title: x.name, sub: `${x.address || ''}${x.is_active ? '' : ' · verborgen'}`,
      })));
      setUsers((u.data || []).map((x) => ({ id: x.id, title: x.name || x.email || 'Onbekend', sub: x.email || '' })));
    }, 200);
    return () => { cancelled = true; clearTimeout(t); };
  }, [query]);

  const pages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return ADMIN_DESTS.filter((d) => (d.g + ' ' + d.name + ' ' + (d.terms ?? []).join(' ')).toLowerCase().includes(q)).slice(0, 6);
  }, [query]);

  const close = () => { onOpenChange(false); setQuery(''); };

  const pickUser = async (id: string) => {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
    if (error || !data) { toast.error('Gebruiker niet gevonden'); return; }
    close();
    openUser(data);
  };

  return (
    <AdminDialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : close())} title="Zoeken" type="search">
      <Command label="Zoeken" loop shouldFilter={false}>
        <CommandInput autoFocus value={query} onValueChange={setQuery} placeholder="Zoek restaurant, gebruiker of pagina…" />
        <CommandList className="cmdlist">
          {query.trim().length >= 2 && <CommandEmpty>Geen resultaten</CommandEmpty>}
          {restaurants.length > 0 && (
            <CommandGroup heading="Restaurants">
              {restaurants.map((r) => (
                <CommandItem key={r.id} value={'r-' + r.id} onSelect={() => { close(); openRestaurant(r.id); }}>
                  <Store />
                  {r.title}
                  <small className="ml-auto">{r.sub}</small>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {pages.length > 0 && (
            <CommandGroup heading="Pagina’s">
              {pages.map((p) => (
                <CommandItem key={p.id} value={'p-' + p.id} onSelect={() => { close(); go(p.id); }}>
                  <FolderOpen />
                  {p.name}
                  <small className="ml-auto">{p.g}</small>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {users.length > 0 && (
            <CommandGroup heading="Gebruikers">
              {users.map((u) => (
                <CommandItem key={u.id} value={'u-' + u.id} onSelect={() => pickUser(u.id)}>
                  <UserRound />
                  {u.title}
                  <small className="ml-auto">{u.sub}</small>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </Command>
    </AdminDialog>
  );
}
