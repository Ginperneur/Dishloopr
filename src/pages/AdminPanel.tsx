import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen, ChartNoAxesCombined, ChevronsUpDown, Database, Inbox, LayoutGrid, Mail, Menu, Moon, RefreshCw,
  Search, Settings, Shield, Store, Sun, Wallet, type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useAdminCheck } from '@/hooks/useAdminCheck';
import { useTheme } from '@/components/theme/ThemeProvider';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import logoLight from '@/assets/dishloopr-logo-wordmark.png';
import logoDark from '@/assets/dishloopr-logo-wordmark-dark.png';
import '@/components/admin/admin.css';
import { KeepAlive } from '@/components/admin/KeepAlive';
import { AdminSearch } from '@/components/admin/AdminSearch';
import { FunctionMenu, emptyMenu, type MenuState } from '@/components/admin/FunctionMenu';
import { ADMIN_DESTS, MENU_LEVELS, QUEUES, groupOf, legacyTarget, pathFor, resolvePath } from '@/components/admin/adminRoutes';
import { QUEUE_SNAPSHOT_KEY, RESTAURANTS_KEY, fetchQueueSnapshot } from '@/components/admin/adminQueues';
import { AdminContext, AdminDialog, Icon, pair, type AdminApi } from '@/components/admin/ui';
import { AdminScreen } from '@/components/admin/AdminScreen';

const UserProfileModal = lazy(() => import('@/components/admin/UserProfileModal').then((m) => ({ default: m.UserProfileModal })));

const GROUPS: [string, LucideIcon, string][] = [
  ['Vandaag', Inbox, 'today'],
  ['Restaurants', Store, 'restaurants'],
  ['Datakwaliteit', Database, 'kwaliteit'],
  ['Berichten', Mail, 'campagnes'],
  ['Catalogus', BookOpen, 'catalogus'],
  ['Omzet', Wallet, 'package-orders'],
  ['Inzichten', ChartNoAxesCombined, 'kpi'],
];

export default function AdminPanel() {
  const { user, loading: authLoading } = useAuth();
  const { isAdmin, loading: adminLoading } = useAdminCheck();

  if (authLoading || adminLoading) {
    return (
      <div className="min-h-[100svh] bg-background flex items-center justify-center" aria-busy="true">
        <div className="animate-pulse space-y-4 w-full max-w-md">
          <div className="h-8 w-64 bg-muted rounded mx-auto" />
          <div className="grid grid-cols-2 gap-4">{[1, 2, 3, 4].map((i) => <div key={i} className="h-24 bg-muted rounded-lg" />)}</div>
        </div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (!isAdmin) {
    return (
      <div className="min-h-[100svh] bg-background flex items-center justify-center">
        <div className="text-center">
          <Shield className="h-16 w-16 mx-auto text-destructive mb-4" />
          <h1 className="text-2xl font-bold mb-2">Toegang geweigerd</h1>
          <p className="text-muted-foreground">Je hebt geen toegang tot het admin panel.</p>
        </div>
      </div>
    );
  }
  return <AdminShell userId={user.id} />;
}

/** Old `/admin?section=..` links: the matching new path, with their other parameters. */
function legacyRedirect(search: string) {
  const params = new URLSearchParams(search);
  if (!params.has('section')) return null;
  const target = legacyTarget(params.get('section'), params.get('open'));
  params.delete('section');
  params.delete('open');
  const rest = params.toString();
  return pathFor(target ?? 'today') + (rest ? '?' + rest : '');
}

function AdminShell({ userId }: { userId: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === 'dark';
  const [portal, setPortal] = useState<HTMLElement | null>(null);
  const [dialog, setDialog] = useState<null | 'tools' | 'search'>(null);
  const [menu, setMenu] = useState<MenuState>(emptyMenu);
  const [userModal, setUserModal] = useState<unknown>(null);
  const [versions, setVersions] = useState<Record<string, number>>({});
  const menuTrigger = useRef<HTMLElement | null>(null);
  const mainRef = useRef<HTMLElement>(null);

  const sub = location.pathname.replace(/^\/admin\/?/, '');
  const legacy = !sub ? legacyRedirect(location.search) : null;
  const resolved = resolvePath(sub);
  const id = resolved?.id ?? 'missing';
  const group = resolved ? groupOf(id) : 'Vandaag';

  // The last page of every group and the restaurant list's filters, so a group opens where you left it.
  const last = useRef(new Map<string, string>());
  const listSearch = useRef('');
  useEffect(() => {
    if (!resolved) return;
    if (id === 'restaurants') listSearch.current = location.search;
    if (group !== 'Systeem') last.current.set(group, location.pathname + location.search);
  }, [location.pathname, location.search]); // eslint-disable-line react-hooks/exhaustive-deps

  // Bricolage Grotesque 600 and 800 are only needed here; the public pages load 700.
  useEffect(() => {
    const href = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700;800&display=swap';
    if (document.querySelector(`link[href="${href}"]`)) return;
    document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'stylesheet', href }));
  }, []);

  // "Terug" from a restaurant returns to the kept list at its old position; a fresh list may need a few frames to grow tall enough.
  useLayoutEffect(() => {
    const y = (location.state as { restoreScroll?: number } | null)?.restoreScroll;
    if (y == null) return;
    let tries = 0;
    const step = () => { window.scrollTo(0, y); if (Math.abs(window.scrollY - y) > 2 && ++tries < 60) requestAnimationFrame(step); };
    step();
  }, [location.key]); // eslint-disable-line react-hooks/exhaustive-deps

  const focusMain = () => requestAnimationFrame(() => mainRef.current?.focus({ preventScroll: true }));

  const go = useCallback((to: string, query = '') => {
    menuTrigger.current = null;
    setDialog(null);
    const q = to === 'restaurants' && !query ? listSearch.current : query;
    navigate(pathFor(to) + q);
    window.scrollTo(0, 0);
    focusMain();
  }, [navigate]);

  const openRestaurant = useCallback((rid: string, tab = 'overzicht') => {
    setDialog(null);
    const here = location.pathname.startsWith('/admin/restaurants/' + rid + '/');
    navigate(`/admin/restaurants/${rid}/${tab}`, {
      replace: here,
      state: here ? location.state : { back: location.pathname + location.search, scroll: window.scrollY },
    });
    if (!here) window.scrollTo(0, 0);
  }, [navigate, location]);

  const changed = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: QUEUE_SNAPSHOT_KEY });
    queryClient.invalidateQueries({ queryKey: RESTAURANTS_KEY });
    queryClient.invalidateQueries({ queryKey: ['admin-today-extras'] });
  }, [queryClient]);

  const api = useMemo<AdminApi>(() => ({ go, openRestaurant, openUser: setUserModal, changed, portal }), [go, openRestaurant, changed, portal]);

  // One count request for the sidebar and Vandaag; Vandaag itself refreshes it every 20 seconds.
  const { data: snapshot } = useQuery({ queryKey: QUEUE_SNAPSHOT_KEY, queryFn: fetchQueueSnapshot, refetchInterval: 60_000 });
  const todayCount = snapshot
    ? QUEUES.reduce((s, q) => s + (q.back || q.badge === 'menuMissing' ? 0 : snapshot[q.badge].count), 0)
    : 0;
  const counts: Record<string, number> = { Vandaag: todayCount, Berichten: snapshot?.outreachReplies.count ?? 0 };

  const { data: me } = useQuery({
    queryKey: ['admin-me', userId],
    staleTime: 10 * 60_000,
    queryFn: async () => (await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()).data,
  });
  const myName = me?.name || me?.email || 'Beheerder';
  const initials = myName.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');

  const openTools = (e?: React.MouseEvent<HTMLElement>) => {
    menuTrigger.current = e?.currentTarget ?? null;
    setMenu(emptyMenu);
    setDialog('tools');
  };

  // Cmd/Ctrl+K: the separate search for restaurants, users and pages. Never two dialogs at once.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setDialog((d) => (d === 'search' ? null : 'search'));
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  useEffect(() => {
    const d = ADMIN_DESTS.find((x) => x.id === id);
    document.title = (d?.name ?? group) + ' | Dishloopr Beheer';
  }, [id, group]);

  if (legacy) return <Navigate to={legacy} replace />;

  const screenKey = group === 'Vandaag' && id !== 'overzicht' ? 'today' : id === 'restaurant' ? 'restaurant:' + resolved!.restaurant!.id : id;
  const refresh = () => {
    setVersions((v) => ({ ...v, [screenKey]: (v[screenKey] ?? 0) + 1 }));
    queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('admin') });
    toast.success('Gegevens vernieuwd');
  };
  const logo = <img className="word" src={dark ? logoDark : logoLight} alt="Dishloopr" />;

  return (
    <AdminContext.Provider value={api}>
      <div className="dl-admin shell">
        <aside className="dl-aside">
          <button type="button" className="brand" onClick={() => go('today')}>{logo}</button>
          <nav className="dl-nav" aria-label="Hoofdmenu">
            {GROUPS.map(([label, I, root]) => {
              const n = counts[label] ?? 0;
              return (
                <button
                  type="button"
                  key={label}
                  aria-current={group === label ? 'page' : undefined}
                  className={'navitem ' + (group === label ? 'selected' : '')}
                  onClick={() => {
                    const saved = last.current.get(label);
                    if (label === 'Restaurants' || label === group || !saved) go(root);
                    else { navigate(saved); focusMain(); }
                  }}
                >
                  <I size={19} />
                  {label}
                  {n > 0 && <b className="count">{n}</b>}
                </button>
              );
            })}
          </nav>
          <div className="sidebottom">
            <button type="button" className="navitem" onClick={openTools}>
              <LayoutGrid size={18} />
              Alle functies
            </button>
            <button type="button" className="navitem" onClick={() => go('settings')}>
              <Settings size={18} />
              Systeem
            </button>
            <button type="button" className="persona" onClick={() => me && setUserModal(me)}>
              <span className="avatar">{initials || 'B'}</span>
              {pair(myName, 'Beheerder')}
              <ChevronsUpDown size={16} />
            </button>
          </div>
        </aside>
        <div className="body">
          <header className="dl-header">
            <div className="mob moblogo">
              <Icon i={Menu} label="Alle functies" onClick={openTools} />
              <button type="button" onClick={() => go('today')}>{logo}</button>
            </div>
            <button type="button" className="searchbox" onClick={() => setDialog('search')}>
              <Search size={17} />
              Zoek restaurants, gebruikers of pagina’s<kbd>⌘ K</kbd>
            </button>
            <div className="flex items-center gap-2">
              <div className="mob">
                <Icon i={Search} label="Zoeken" onClick={() => setDialog('search')} />
              </div>
              <div className="desk flex gap-1">
                <Icon i={RefreshCw} label="Vernieuwen" onClick={refresh} />
                <Icon i={dark ? Sun : Moon} label={dark ? 'Lichte modus' : 'Donkere modus'} onClick={() => setTheme(dark ? 'light' : 'dark')} />
              </div>
            </div>
          </header>
          <main className="dl-main" ref={mainRef} tabIndex={-1} data-admin-section={id}>
            {resolved ? (
              <KeepAlive
                active={screenKey}
                versions={versions}
                max={6}
                render={(key) => <AdminScreen screenKey={key} active={key === screenKey} id={id} restaurant={resolved.restaurant} />}
              />
            ) : (
              <div className="blank" role="alert">
                <h2>Pagina niet gevonden</h2>
                <p>Deze beheerlink bestaat niet. Kies een bestemming via Alle functies.</p>
              </div>
            )}
          </main>
        </div>

        <AdminDialog
          open={dialog === 'tools'}
          onOpenChange={(o) => !o && setDialog(null)}
          title="Alle functies"
          type="tools"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            const node = window.matchMedia('(pointer:coarse)').matches ? '.tools .dialogtitle' : '#functie-zoeken';
            (portal?.querySelector(node) as HTMLElement | null)?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={(e) => {
            if (menuTrigger.current?.isConnected) { e.preventDefault(); menuTrigger.current.focus({ preventScroll: true }); }
            menuTrigger.current = null;
          }}
        >
          <FunctionMenu entries={ADMIN_DESTS} groups={MENU_LEVELS} state={menu} setState={setMenu} onOpen={(to) => go(to)} />
        </AdminDialog>
        <AdminSearch open={dialog === 'search'} onOpenChange={(o) => setDialog(o ? 'search' : null)} />
        <Suspense fallback={null}>
          {userModal != null && <UserProfileModal user={userModal} open onOpenChange={(o: boolean) => !o && setUserModal(null)} />}
        </Suspense>
        <div ref={setPortal} />
      </div>
    </AdminContext.Provider>
  );
}
