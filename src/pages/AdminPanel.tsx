import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Shield, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { useAuth } from '@/contexts/AuthContext';
import { useAdminCheck } from '@/hooks/useAdminCheck';
import { toast } from 'sonner';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { AdminSearch } from '@/components/admin/AdminSearch';
import { KeepAlive } from '@/components/admin/KeepAlive';
import { ADMIN_GROUPS, resolveSection, type AdminTab } from '@/components/admin/adminNav';
import { QUEUE_SNAPSHOT_KEY, RESTAURANTS_KEY, fetchQueueSnapshot, snapshotToBadges } from '@/components/admin/adminQueues';
import { renderSection, preloadSection, type SectionContext } from '@/components/admin/adminSections';

// Big dialogs load only when first opened.
const RestaurantDetailModal = lazy(() => import('@/components/admin/RestaurantDetailModal').then((m) => ({ default: m.RestaurantDetailModal })));
const UserProfileModal = lazy(() => import('@/components/admin/UserProfileModal').then((m) => ({ default: m.UserProfileModal })));

export default function AdminPanel() {
  const { user, loading: authLoading } = useAuth();
  const { isAdmin, loading: adminLoading } = useAdminCheck();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedRestaurant, setSelectedRestaurant] = useState<unknown>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<unknown>(null);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [versions, setVersions] = useState<Record<string, number>>({});

  // The open page lives in the URL (?section=), so refresh, back and shared links keep it.
  const { group: activeGroup, tab: activeTab } = resolveSection(searchParams.get('section'));
  const activeSection = activeTab.id;
  // Every Vandaag queue opens inside the one Vandaag work list.
  const screen = activeGroup.id === 'today' ? 'today' : activeSection;

  // Each group remembers its last page and filters, so switching back lands where you left off.
  const lastParams = useRef(new Map<string, string>());
  useEffect(() => { lastParams.current.set(activeGroup.id, searchParams.toString()); }, [activeGroup.id, searchParams]);

  const handleNavigateToTab = useCallback((tab: string) => {
    const { group, tab: next } = resolveSection(tab);
    const saved = lastParams.current.get(group.id);
    if (saved && resolveSection(new URLSearchParams(saved).get('section')).tab.id === next.id) {
      setSearchParams(new URLSearchParams(saved));
    } else {
      setSearchParams(next.id === 'today' ? {} : { section: next.id });
    }
  }, [setSearchParams]);

  const handleGroupChange = useCallback((groupId: string) => {
    const saved = lastParams.current.get(groupId);
    if (saved !== undefined) { setSearchParams(new URLSearchParams(saved)); return; }
    const group = ADMIN_GROUPS.find((g) => g.id === groupId);
    if (group) handleNavigateToTab(group.tabs[0].id);
  }, [handleNavigateToTab, setSearchParams]);

  // Open counts for every queue: one request, refreshed every minute.
  const { data: snapshot } = useQuery({
    queryKey: QUEUE_SNAPSHOT_KEY,
    queryFn: fetchQueueSnapshot,
    enabled: isAdmin,
    refetchInterval: 60_000,
  });
  const badges = useMemo(() => snapshotToBadges(snapshot ?? null), [snapshot]);

  const onChanged = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: QUEUE_SNAPSHOT_KEY });
    queryClient.invalidateQueries({ queryKey: RESTAURANTS_KEY });
    queryClient.invalidateQueries({ queryKey: ['admin-users'] });
  }, [queryClient]);

  const ctx = useMemo<SectionContext>(() => ({
    onNavigate: handleNavigateToTab,
    onOpenRestaurant: (r) => { setSelectedRestaurant(r); setDetailModalOpen(true); },
    onOpenUser: (u) => { setSelectedUser(u); setUserModalOpen(true); },
    onChanged,
  }), [handleNavigateToTab, onChanged]);

  // Refresh = remount the open page, so it loads fresh data, plus the shared counts.
  const handleRefresh = () => {
    setVersions((v) => ({ ...v, [screen]: (v[screen] ?? 0) + 1 }));
    onChanged();
    toast.success('Vernieuwd');
  };

  if (authLoading || adminLoading) {
    return (
      <div className="min-h-[100svh] bg-background flex items-center justify-center">
        <div className="animate-pulse space-y-4 w-full max-w-md">
          <div className="h-8 w-64 bg-muted rounded mx-auto" />
          <div className="grid grid-cols-2 gap-4">
            {[1, 2, 3, 4].map(i => <div key={i} className="h-24 bg-muted rounded-lg" />)}
          </div>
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

  const visibleTabs = activeGroup.tabs.filter((t) => !t.hidden);
  const showTabs = visibleTabs.length > 1;
  // Tabs without a sub-heading first, then one labelled row per sub-heading.
  const tabRows: { sub?: string; tabs: AdminTab[] }[] = [];
  for (const t of visibleTabs) {
    const row = tabRows.find((r) => r.sub === t.sub);
    if (row) row.tabs.push(t); else tabRows.push({ sub: t.sub, tabs: [t] });
  }

  return (
    <SidebarProvider>
      <div className="min-h-[100svh] flex w-full bg-background">
        <AdminSidebar activeGroup={activeGroup.id} onGroupChange={handleGroupChange} badges={badges} />

        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 border-b border-border/50 bg-card/50 backdrop-blur-sm flex items-center gap-3 px-4 sticky top-0 z-30">
            <SidebarTrigger className="h-8 w-8 shrink-0" />
            <div className="hidden lg:block min-w-0">
              <h1 className="text-sm font-semibold leading-tight truncate">
                {activeGroup.label}{activeTab.id !== activeGroup.id && activeTab.label !== activeGroup.label && <span className="text-muted-foreground font-normal"> · {activeTab.label}</span>}
              </h1>
              <p className="text-[11px] text-muted-foreground leading-tight truncate">{activeTab.description}</p>
            </div>
            <div className="flex flex-1 items-center justify-end gap-2 min-w-0">
              <AdminSearch onNavigate={handleNavigateToTab} onOpenRestaurant={ctx.onOpenRestaurant} onOpenUser={ctx.onOpenUser} />
              <Button variant="outline" size="sm" onClick={handleRefresh} aria-label="Vernieuwen">
                <RefreshCw className="h-3.5 w-3.5 sm:mr-1.5" />
                <span className="hidden sm:inline">Vernieuwen</span>
              </Button>
            </div>
          </header>

          <main className="flex-1 overflow-auto">
            <div className="p-4 md:p-6 max-w-[1400px]">
              {showTabs && (
                <nav aria-label={`${activeGroup.label} onderdelen`} className="mb-5 space-y-2">
                  {tabRows.map((row) => (
                    <div key={row.sub ?? 'main'} className="flex flex-wrap items-center gap-1.5">
                      {row.sub && <span className="mr-1 w-24 shrink-0 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{row.sub}</span>}
                      {row.tabs.map((tab) => {
                        const isActive = tab.id === activeSection;
                        const count = tab.badge ? badges[tab.badge] : 0;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => handleNavigateToTab(tab.id)}
                            onMouseEnter={() => preloadSection(tab.id)}
                            onFocus={() => preloadSection(tab.id)}
                            aria-current={isActive ? 'page' : undefined}
                            title={tab.description}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-3 text-xs transition-colors ${row.sub ? 'h-7' : 'h-8'} ${
                              isActive
                                ? 'border-primary bg-primary text-primary-foreground font-semibold'
                                : 'border-border/60 bg-card text-muted-foreground hover:text-foreground hover:bg-muted/50'
                            }`}
                          >
                            {tab.label}
                            {count > 0 && (
                              <span className={`rounded-full px-1.5 text-[10px] font-bold ${isActive ? 'bg-primary-foreground/20' : tab.backlog ? 'bg-muted text-muted-foreground' : 'bg-destructive text-destructive-foreground'}`}>
                                {count}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </nav>
              )}

              <KeepAlive active={screen} versions={versions} render={(id) => renderSection(id, ctx)} />
            </div>
          </main>
        </div>
      </div>

      <Suspense fallback={null}>
        {selectedRestaurant != null && (
          <RestaurantDetailModal restaurant={selectedRestaurant} open={detailModalOpen} onOpenChange={setDetailModalOpen} onUpdate={onChanged} />
        )}
        {selectedUser != null && <UserProfileModal user={selectedUser} open={userModalOpen} onOpenChange={setUserModalOpen} />}
      </Suspense>
    </SidebarProvider>
  );
}
