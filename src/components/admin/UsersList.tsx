import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Loader2, Search } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { safeTerm } from './AdminSearch';

const PAGE_SIZE = 50;
const LEVEL_CLASS: Record<string, string> = {
  bronze: 'bg-amber-700/10 text-amber-700 border-amber-700/30',
  silver: 'bg-slate-400/10 text-slate-500 border-slate-400/30',
  gold: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/30',
  platinum: 'bg-purple-500/10 text-purple-600 border-purple-500/30',
};

/** Registered users, one page at a time from the server. */
export function UsersList({ onOpenUser }: { onOpenUser: (user: unknown) => void }) {
  const [typed, setTyped] = useState('');
  const [term, setTerm] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => { setTerm(safeTerm(typed)); setPage(1); }, 250);
    return () => clearTimeout(t);
  }, [typed]);

  const { data, isFetching, isLoading } = useQuery({
    queryKey: ['admin-users', term, page],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      let q = supabase.from('profiles').select('*', { count: 'exact' }).order('created_at', { ascending: false });
      if (term) q = q.or(`name.ilike.%${term}%,email.ilike.%${term}%`);
      const from = (page - 1) * PAGE_SIZE;
      const { data, count, error } = await q.range(from, from + PAGE_SIZE - 1);
      if (error) throw error;
      return { rows: data ?? [], count: count ?? 0 };
    },
  });

  const rows = data?.rows ?? [];
  const pages = Math.max(1, Math.ceil((data?.count ?? 0) / PAGE_SIZE));

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center gap-3 pb-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Naam of e-mail" value={typed} onChange={(e) => setTyped(e.target.value)} className="h-9 pl-9" aria-label="Zoek gebruikers" />
        </div>
        <span className="flex items-center gap-2 text-sm text-muted-foreground">
          {(data?.count ?? 0).toLocaleString('nl-NL')} gebruikers
          {isFetching && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-label="Laden" />}
        </span>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10" />
              <TableHead>Naam</TableHead>
              <TableHead>E-mail</TableHead>
              <TableHead className="text-center">Reviews</TableHead>
              <TableHead className="text-center">Nuttig</TableHead>
              <TableHead className="text-center">Niveau</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Aangemaakt</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              [...Array(6)].map((_, i) => <TableRow key={i}><TableCell colSpan={8}><div className="h-8 animate-pulse rounded bg-muted" /></TableCell></TableRow>)
            ) : rows.length === 0 ? (
              <TableRow><TableCell colSpan={8} className="py-8 text-center text-muted-foreground">Geen gebruikers gevonden.</TableCell></TableRow>
            ) : rows.map((u) => {
              const level = u.reviewer_level || 'bronze';
              const days = Math.floor((Date.now() - new Date(u.updated_at || u.created_at).getTime()) / 86_400_000);
              const active = days < 90;
              const initials = (u.name || u.email || '?').slice(0, 2).toUpperCase();
              return (
                <TableRow key={u.id} className="cursor-pointer hover:bg-muted/50" onClick={() => onOpenUser(u)}>
                  <TableCell>
                    <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-xs font-bold text-primary">
                      {u.avatar_url ? <img src={u.avatar_url} alt="" className="h-full w-full object-cover" /> : initials}
                    </div>
                  </TableCell>
                  <TableCell className="font-medium">{u.name || '(Geen naam)'}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{u.email}</TableCell>
                  <TableCell className="text-center font-medium">{u.total_reviews || 0}</TableCell>
                  <TableCell className="text-center text-sm">{u.helpful_votes || 0}</TableCell>
                  <TableCell className="text-center"><Badge className={`${LEVEL_CLASS[level] || LEVEL_CLASS.bronze} border text-[10px] capitalize`}>{level}</Badge></TableCell>
                  <TableCell>
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <span className={`h-2 w-2 rounded-full ${active ? 'bg-green-500' : 'bg-muted-foreground/30'}`} />
                      {active ? 'Actief' : 'Inactief'}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{new Date(u.created_at).toLocaleDateString('nl-NL')}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        {pages > 1 && (
          <div className="mt-4 flex items-center justify-between border-t pt-4">
            <p className="text-sm text-muted-foreground">Pagina {page} van {pages}</p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" aria-label="Vorige pagina" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="h-4 w-4" /></Button>
              <Button variant="outline" size="sm" aria-label="Volgende pagina" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}><ChevronRight className="h-4 w-4" /></Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
