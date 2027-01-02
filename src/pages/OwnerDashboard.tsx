// Owner dashboard in the approved mockup layout (handover Dishloopr-Eigenaren): five places with their
// own URL under /eigenaar, a sidebar on desktop, a bottom bar on mobile and one searchable function list
// (hamburger and Cmd+K). Every function of the previous dashboard is reachable from here; data, rights
// and payments go through the same components and server functions as before.
import { useState, useEffect, useMemo, type ReactNode } from 'react';
import { Navigate, Link, useNavigate, useParams, useSearchParams, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight, Bell, Bookmark, BookOpen, CalendarDays, Camera, ChartNoAxesColumn, ChartSpline, CheckCircle2,
  ChevronRight, ChevronsUpDown, Circle, Info, MousePointerClick, CircleCheck, Clock3, Eye, HelpCircle, House, Layers3,
  LockKeyhole, Megaphone, Menu, MessageSquareText, Moon, QrCode, ReceiptText, Search, Settings,
  RefreshCw, ShieldCheck, Store, Sun, Tag as TagIcon, UserRound, Users, Utensils, BadgeCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { SEOHead } from '@/components/seo/SEOHead';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { useTheme } from '@/components/theme/ThemeProvider';
import { useAuth } from '@/contexts/AuthContext';
import { useOwnerDashboard, type ReviewWithProfile } from '@/hooks/useOwnerDashboard';
import { useRestaurantClaims } from '@/hooks/useRestaurantClaims';
import { useRestaurantDescription } from '@/hooks/useRestaurantDescription';
import { useOwnerProCheckout } from '@/hooks/useOwnerProCheckout';
import { useOwnerTier } from '@/hooks/useOwnerTier';
import { useMarketInsights } from '@/hooks/useMarketInsights';
import { useRestaurantDishes } from '@/hooks/useRestaurantDishes';
import { supabase } from '@/integrations/supabase/client';
import { pageTasks, type PageTask } from '@/lib/pageScore';
import { ownerFirstName, safePercent } from '@/lib/ownerFormat';
import { sellsWebPackages } from '@/lib/native';
import { PRICES, euroCents } from '@/lib/paidPricing';
import { sellsProInApp } from '@/lib/storePro';
import { optimizedImage } from '@/lib/imageUrl';
import {
  ANALYTICS, CONTENT, KEYWORDS, KNOWN, OTHER, PAGES, SUBNAV, areaOf, needsWeb, pathOf, resolveKey, titleOf, type Area,
} from '@/lib/eigenaarNav';
import { type ClaimPermissions, isClaimInReview } from '@/types/claims';
import { B, Box, EmptyState, Heading, Icon, Lines, Photo, Row, Tag, TabsBar, To } from '@/components/eigenaar/ui';
import { ReplyDialog, ReviewItem } from '@/components/eigenaar/Reviews';
import { BekendOm } from '@/components/eigenaar/BekendOm';
import '@/components/eigenaar/eigenaar.css';
import '@/components/eigenaar/eigenaar-app.css';
import logoLight from '@/assets/dishloopr-logo-wordmark.png';
import logoDark from '@/assets/dishloopr-logo-wordmark-dark.png';

import { OwnerDashboardSkeleton } from '@/components/owner/OwnerDashboardSkeleton';
import { OwnerContactCard } from '@/components/owner/OwnerContactCard';
import { NotificationBell } from '@/components/owner/NotificationBell';
import { QuickShareMenu } from '@/components/owner/QuickShareMenu';
import { PagePreviewCard } from '@/components/owner/PagePreviewCard';
import { PackagesSummary, usePackageLines } from '@/components/owner/PackagesSummary';
import { AnalyticsTab } from '@/components/owner/AnalyticsTab';
import { SpotlightBooking } from '@/components/owner/SpotlightBooking';
import { PaidPlacementReport } from '@/components/owner/PaidPlacementReport';
import { TestVisitRequest } from '@/components/owner/TestVisitRequest';
import { RoutingSlotsManager } from '@/components/owner/RoutingSlotsManager';
import { OptimizationDashboard } from '@/components/optimization/OptimizationDashboard';
import { SimulationMode } from '@/components/optimization/SimulationMode';
import { DishAnalytics } from '@/components/owner/DishAnalytics';
import { SearchRanking } from '@/components/owner/SearchRanking';
import { MenuItemsManager } from '@/components/admin/MenuItemsManager';
import { OwnerMenuUpload } from '@/components/owner/OwnerMenuUpload';
import { DishConfirmation } from '@/components/owner/DishConfirmation';
import { TagRequestForm } from '@/components/owner/TagRequestForm';
import { TagManager } from '@/components/owner/TagManager';
import { RestaurantImageUpload } from '@/components/admin/RestaurantImageUpload';
import { ReviewIntelligence } from '@/components/owner/ReviewIntelligence';
import { NeighborhoodAnalysis } from '@/components/owner/NeighborhoodAnalysis';
import { PeakHoursInsight } from '@/components/owner/PeakHoursInsight';
import { PromotionROI } from '@/components/owner/PromotionROI';
import { OwnerEventsManager } from '@/components/owner/OwnerEventsManager';
import { EventsCalendarView } from '@/components/owner/EventsCalendarView';
import { SocialLinksManager } from '@/components/owner/SocialLinksManager';
import { ReservationLinkManager } from '@/components/owner/ReservationLinkManager';
import { ReservationIntegrations } from '@/components/owner/ReservationIntegrations';
import { ReservationStatsCard } from '@/components/owner/ReservationStatsCard';
import { NewsletterPlacement } from '@/components/owner/NewsletterPlacement';
import { InvoicesTab } from '@/components/owner/InvoicesTab';
import { QRCodeGenerator } from '@/components/owner/QRCodeGenerator';
import { CompetitorBenchmark } from '@/components/owner/CompetitorBenchmark';
import { DealsManager } from '@/components/owner/DealsManager';
import { WeeklyReportToggle } from '@/components/owner/WeeklyReportToggle';
import { AnomalyAlertToggle } from '@/components/owner/AnomalyAlertToggle';
import { EventReportToggle } from '@/components/owner/EventReportToggle';
import { ProGate } from '@/components/owner/ProGate';
import { OwnerFunnel } from '@/components/owner/OwnerFunnel';
import { SearchTermHeatmap } from '@/components/owner/SearchTermHeatmap';
import { ChannelAttribution } from '@/components/owner/ChannelAttribution';
import { WeeklyRecommendations } from '@/components/owner/WeeklyRecommendations';
import { HistoricalBenchmark } from '@/components/owner/HistoricalBenchmark';
import { InsightsExportButton } from '@/components/owner/InsightsExportButton';
import { FunnelAnomalies } from '@/components/owner/FunnelAnomalies';
import { ResponseTemplatesManager } from '@/components/owner/ResponseTemplatesManager';
import { TeamMembersManager } from '@/components/owner/TeamMembersManager';
import { InternalFeedbackInbox } from '@/components/owner/InternalFeedbackInbox';
import { PromoCodesManager } from '@/components/owner/PromoCodesManager';
import { LoyaltyProgramManager } from '@/components/owner/LoyaltyProgramManager';
import { SocialPostGenerator } from '@/components/owner/SocialPostGenerator';
import { UpgradeToProCard } from '@/components/owner/UpgradeToProCard';
import { ProSubscriptionCard } from '@/components/owner/ProSubscriptionCard';
import { ProGrowthInsights } from '@/components/owner/ProGrowthInsights';
import { OpeningHoursExceptions } from '@/components/owner/OpeningHoursExceptions';
import { MultiLanguageProfile } from '@/components/owner/MultiLanguageProfile';
import { BasicInfoEditor } from '@/components/owner/BasicInfoEditor';
import { ParkingEditor } from '@/components/restaurant/ParkingEditor';
import { CrossPromotionManager } from '@/components/owner/CrossPromotionManager';
import { BestTimeToPost } from '@/components/owner/BestTimeToPost';
import { LostToCompetitor } from '@/components/owner/LostToCompetitor';
import { ContactDetailsEditor } from '@/components/owner/ContactDetailsEditor';
import { AccountSettings } from '@/components/owner/AccountSettings';
import { MyPackagesCard } from '@/components/owner/MyPackagesCard';
import { OwnerCollectionStatus } from '@/components/owner/OwnerCollectionStatus';
import { UitgelichtOffers } from '@/components/owner/UitgelichtOffers';
import { PendingClaimCodes } from '@/components/claims/PendingClaimCodes';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the screens read many optional restaurant columns
type AnyRestaurant = Record<string, any>;
type Act = [string, string, () => void];
const NAV_ICONS: Record<Area, typeof House> = {
  vandaag: House, pagina: Store, gasten: MessageSquareText, resultaat: ChartNoAxesColumn, zichtbaarheid: Megaphone, instellingen: Settings,
};
// Page-score tasks open the screen where they are done.
const TASK_KEY: Record<string, string> = {
  dishes: 'upload', suggested: 'pagina', photos: 'fotos', hours: 'tijden', contact: 'profiel', description: 'profiel', social: 'sociaal', reviews: 'gasten',
};
// Query parameters that Stripe, mails and native returns add; they are handled once and then dropped.
const RETURN_PARAMS = ['verification', 'claimId', 'newsletter', 'placementId', 'pro_checkout', 'featured', 'listing', 'sponsored',
  'event_checkout', 'simulation', 'promo', 'tag_added', 'payment', 'package_checkout', 'spotlight', 'section', 'tab'];

// Screens a team member does not open: payments and packages, Owner Pro, the team, paid requests and
// guest return actions. The database refuses these to team members as well.
const OWNER_ONLY = new Set(['zichtbaarheid', 'aanbod', 'rapport', 'facturen', 'team', 'test', 'kalender', 'pro', 'tag-aanvraag',
  'collecties', 'simulatie', 'reserveren', 'zenchef', 'terug', 'codes', 'deals', 'stempelkaart', 'samen', 'analyse-18']);
const today = () => {
  const s = new Date().toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return s[0].toUpperCase() + s.slice(1);
};
const num = (x: number | null | undefined) => (x == null ? '—' : x.toLocaleString('nl-NL'));

export default function OwnerDashboard() {
  const { user, loading: authLoading } = useAuth();
  const params = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === 'dark';
  const { refreshStatus: refreshProStatus, restore, openPortal } = useOwnerProCheckout();
  const web = sellsWebPackages();
  const { restaurants, selectedRestaurant, setSelectedRestaurant, reviews, analytics, loading, failed, reload, respondToReview, cityName } = useOwnerDashboard();
  const { getPermissions, userClaims, refetch: refreshClaims } = useRestaurantClaims();
  const [permissions, setPermissions] = useState<ClaimPermissions | null>(null);
  const [dlg, setDlg] = useState<null | 'zoek' | 'restaurants' | 'pagina' | 'hulp' | 'contact'>(null);
  const [replyTo, setReplyTo] = useState<ReviewWithProfile | null>(null);
  const [reviewLimit, setReviewLimit] = useState(10);
  // Dish prices and menu items share prices by name, so each list reloads when the other one changes it.
  const [menuEdits, setMenuEdits] = useState(0);
  const [dishPriceEdits, setDishPriceEdits] = useState(0);
  const [ownerFull, setOwnerFull] = useState<string | null>(null);

  // The URL is the state: /eigenaar/<key>. Old entry points (/owner, /dashboard, /owner-dashboard, ?tab=, ?section=) resolve here.
  const key = resolveKey(params.key ?? searchParams.get('tab') ?? searchParams.get('section'));
  const area = areaOf(key);
  const go = (k: string, replace = false) => {
    navigate(pathOf(k), { replace });
    setDlg(null);
    window.scrollTo(0, 0);
  };

  const { dishes: restaurantDishes } = useRestaurantDishes({ restaurantId: selectedRestaurant?.id || '', enabled: !!selectedRestaurant?.id });
  const { competitors, peakHours, peakDays, promotionROI } = useMarketInsights(
    selectedRestaurant?.id, selectedRestaurant?.city_id, selectedRestaurant?.cuisines || [],
  );
  const { data: ownerTier } = useOwnerTier(selectedRestaurant?.id);
  const isPro = ownerTier === 'pro';
  const patchR = (p: Record<string, unknown>) => selectedRestaurant && setSelectedRestaurant({ ...selectedRestaurant, ...p } as typeof selectedRestaurant);
  const { data: packageLines = [] } = usePackageLines(selectedRestaurant?.id, isPro);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase.from('profiles').select('name').eq('id', user.id).maybeSingle();
      setOwnerFull(data?.name?.trim() || user.user_metadata?.name || ownerFirstName({ email: user.email }) || null);
    })();
  }, [user]);

  const { data: ownDescription } = useRestaurantDescription(selectedRestaurant?.id);

  // Menu minimum for full visibility and the restaurant's count towards it (same rule as the public site).
  const { data: menuProgress } = useQuery({
    queryKey: ['owner-menu-progress', selectedRestaurant?.id],
    enabled: !!selectedRestaurant?.id,
    queryFn: async () => {
      const rpc = supabase.rpc.bind(supabase) as unknown as (fn: string, args?: Record<string, unknown>) => Promise<{ data: unknown }>;
      const [min, count] = await Promise.all([
        rpc('visibility_menu_minimum'),
        rpc('menu_dish_count', { p_restaurant_id: selectedRestaurant!.id }),
      ]);
      return { minimum: Number(min.data ?? 5) || 5, count: Number(count.data ?? 0) };
    },
  });

  const unansweredReviews = reviews.filter(r => !r.owner_response).length;
  const suggestedDishCount = restaurantDishes.filter(d => d.status === 'suggested').length;
  const activeClaim = selectedRestaurant
    ? userClaims.find(c => c.restaurant_id === selectedRestaurant.id && !['superseded', 'rejected'].includes(c.status))
    : undefined;
  const pending = activeClaim ? isClaimInReview(activeClaim) : false;

  useEffect(() => {
    document.title = titleOf(key) + ' | Dishloopr';
  }, [key]);

  const loadPermissions = async () => {
    if (!selectedRestaurant) return;
    setPermissions(await getPermissions(selectedRestaurant.id));
  };

  // Returns from Stripe, the app stores and mails. A success parameter is only a message: status itself
  // always comes from the server (claims, check-owner-pro-status, package_orders).
  useEffect(() => {
    const has = (k: string) => searchParams.has(k);
    const v = (k: string) => searchParams.get(k);
    let dest: string | null = null;
    if (v('verification') === 'success' && v('claimId')) {
      refreshClaims?.();
      setTimeout(() => { loadPermissions(); refreshClaims?.(); }, 2000);
      toast.info('We controleren je betaling', { description: 'Daarna controleren we je aanvraag binnen 2 werkdagen.', duration: 10000 });
      dest = 'vandaag';
    } else if (v('verification') === 'cancelled') { toast.error('Betaling geannuleerd.'); dest = 'vandaag'; }
    if (v('newsletter') === 'success') { toast.info('We controleren je betaling', { description: 'Je plaatsing staat bij Aanbod zodra Stripe de betaling bevestigt. Ons team controleert hem voor verzending.', duration: 10000 }); dest = 'aanbod'; }
    else if (v('newsletter') === 'cancelled') { toast.info('Nieuwsbrief betaling geannuleerd.'); dest = 'aanbod'; }
    if (v('pro_checkout') === 'success') {
      toast.info('We controleren je betaling', { description: 'Owner Pro staat aan zodra Stripe de betaling bevestigt. Dat duurt meestal een paar seconden.', duration: 12000 });
      refreshProStatus();
      setTimeout(() => refreshProStatus(), 3000);
      dest = 'resultaat';
    } else if (v('pro_checkout') === 'cancelled') { toast.info('Pro upgrade geannuleerd.'); dest = 'pro'; }
    if (v('featured') === 'success' || v('listing') === 'success' || v('sponsored') === 'success') {
      toast.info('We controleren je betaling', { description: 'Je plek staat bij Zichtbaarheid zodra de betaling is bevestigd.', duration: 10000 });
      dest = 'zichtbaarheid';
    } else if (v('featured') === 'cancelled') { toast.info('Premium plek niet afgerond.'); dest = 'zichtbaarheid'; }
    if (has('event_checkout')) {
      if (v('event_checkout') === 'success') toast.info('We controleren je betaling', { description: 'Je evenement gaat online zodra de betaling is bevestigd.', duration: 10000 });
      dest = 'kalender';
    }
    if (v('section') === 'evenementen') dest = 'kalender';
    if (v('simulation') === 'success') { toast.info('We controleren je betaling', { description: 'Je tegoed staat bij Wat als? zodra de betaling is bevestigd.', duration: 10000 }); dest = 'simulatie'; }
    if (v('promo') === 'success') { toast.info('We controleren je betaling', { description: 'Je plek bij Vraag doorsturen verschijnt zodra de betaling is bevestigd.', duration: 10000 }); dest = 'aanbod'; }
    if (v('spotlight') === 'success') { toast.info('We controleren je betaling', { description: 'Je Stadsspotlight staat bij Aanbod zodra de betaling is bevestigd.', duration: 10000 }); dest = 'aanbod'; }
    if (has('tag_added') || has('payment')) {
      if (has('tag_added')) toast.info(`Tag ${v('tag_added')} wordt verwerkt`, { description: 'Je tag staat op je pagina zodra hij is verwerkt.', duration: 10000 });
      else if (v('payment') === 'success') toast.info('We controleren je betaling', { description: 'Je promotie staat bij Zichtbaarheid zodra de betaling is bevestigd.', duration: 10000 });
      else toast.info('Betaling niet afgerond.');
      dest = has('tag_added') ? 'aanbod' : 'zichtbaarheid';
    }
    if (has('package_checkout')) {
      if (v('package_checkout') === 'success') toast.info('We controleren je betaling', { description: 'Je pakket staat bij Zichtbaarheid zodra de betaling is bevestigd.', duration: 10000 });
      dest = 'zichtbaarheid';
    }
    const legacyPath = !location.pathname.startsWith('/eigenaar/') || !params.key || !KNOWN.has(params.key);
    if (dest || legacyPath || RETURN_PARAMS.some(has)) {
      const keep = v('welcome') === '1' ? '?welcome=1' : '';
      navigate(pathOf(dest ?? key) + keep, { replace: true });
    }
  }, [searchParams, location.pathname]);

  useEffect(() => {
    // Clear the previous restaurant's rights first, so no screen shows them for the new one.
    setPermissions(null);
    if (selectedRestaurant) loadPermissions();
  }, [selectedRestaurant?.id]);

  // Cmd+K / Ctrl+K opens the function list, ? the shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setDlg(d => (d === 'zoek' ? null : 'zoek'));
      } else if (e.key === '?' && !(e.target as HTMLElement).closest('input,textarea,select,[contenteditable]')) {
        setDlg(d => d ?? 'hulp');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const isVerified = permissions?.isVerifiedOwner ?? false;
  // Team members (Owner Pro) work on the page, guests and results; the rest stays with the owner.
  const team = permissions?.isTeamMember === true;
  const allowed = (k: string) => !team || !OWNER_ONLY.has(k);
  const permsLoading = !!selectedRestaurant && permissions === null;
  const r = selectedRestaurant as AnyRestaurant | null;
  const hidden = !!r && !r.is_active;
  const tasks = useMemo(() => pageTasks({
    isVerified,
    description: ownDescription,
    images: r?.images,
    openingHours: r?.opening_hours,
    phone: r?.phone,
    websiteUrl: r?.website_url,
    instagramUrl: r?.instagram_url,
    tiktokUrl: r?.tiktok_url,
    approvedDishes: menuProgress?.count ?? restaurantDishes.filter(d => d.status === 'verified_by_owner' || d.status === 'approved_by_admin').length,
    suggestedDishes: suggestedDishCount,
    menuMinimum: menuProgress?.minimum ?? 5,
    unansweredReviews,
  }), [isVerified, r, ownDescription, menuProgress, restaurantDishes, suggestedDishCount, unansweredReviews]);

  // Check the user before the restaurant load: that load never starts without a user, so it would stay loading.
  if (authLoading) return <OwnerDashboardSkeleton />;
  if (!user) return <Navigate to={'/login?redirect=' + encodeURIComponent(location.pathname)} replace />;
  if (loading) return <OwnerDashboardSkeleton />;

  const logo = (
    <Link className="logo" to={pathOf('vandaag')}>
      <img src={dark ? logoDark : logoLight} alt="Dishloopr" />
    </Link>
  );

  if (failed) {
    return (
      <div className="eig">
        <SEOHead title="Je restaurant | Dishloopr" description="Beheer je restaurant op Dishloopr." noindex />
        <main className="innerwork solo" id="owner-main" tabIndex={-1}>
          {logo}
          <div role="alert">
            <EmptyState i={RefreshCw} h="Je restaurants laden niet" t="Controleer je verbinding en probeer het opnieuw."
              b="Opnieuw proberen" fn={reload} />
          </div>
        </main>
      </div>
    );
  }

  if (restaurants.length === 0) {
    return (
      <div className="eig">
        <SEOHead title="Je restaurant | Dishloopr" description="Beheer je restaurant op Dishloopr." noindex />
        <main className="innerwork solo" id="owner-main" tabIndex={-1}>
          {logo}
          <PendingClaimCodes fallback={
            <EmptyState i={Store} h="Nog geen restaurant" t="Zoek de pagina van je restaurant om te beginnen."
              b="Zoek je restaurant" fn={() => navigate('/claim')} />
          } />
        </main>
      </div>
    );
  }

  // Verification runs on the claim page of the mockup: domain code or proof. Paid, Google, DNS and HTML
  // routes are no longer offered for new claims; claims already paid are still settled by the webhook.
  const verify = () => r && navigate('/claim/' + r.slug);
  const openTask = (t: PageTask) => (t.tab === 'verify' ? verify() : go(TASK_KEY[t.id] ?? 'vandaag'));
  const proOpen = () => go('pro');
  const saveToggle = async (column: string, value: boolean, labels: [string, string], extra?: () => Promise<unknown>) => {
    if (!r) return;
    const { error } = await supabase.from('restaurants').update({ [column]: value } as never).eq('id', r.id);
    if (error) { toast.error('Kon instelling niet opslaan'); return; }
    if (value && extra) await extra();
    toast.success(value ? labels[0] : labels[1]);
    patchR({ [column]: value });
  };
  const markDishes = (patch: Record<string, boolean>) => async () => {
    await supabase.from('restaurant_dishes').update(patch as never).eq('restaurant_id', r!.id).neq('status', 'rejected');
  };

  // ---------- shared pieces ----------
  const status = () =>
    permsLoading ? null
      : pending ? <Tag t="ochre"><Clock3 /> In controle</Tag>
      : !isVerified ? <Tag><LockKeyhole />Beperkte toegang</Tag>
      : hidden ? <Tag t="ochre"><Eye />Verborgen</Tag>
      : <Tag t="green"><BadgeCheck />Geverifieerd</Tag>;
  const gated = () => (
    <Box cls="locked">
      <div className="pad stack">
        <LockKeyhole size={28} />
        <h2>{pending ? 'Je aanvraag is in controle' : 'Bevestig eerst je toegang'}</h2>
        <p>{pending ? 'Na goedkeuring kun je hier verder.' : 'Alleen geverifieerde eigenaren en hun team kunnen deze gegevens bekijken of wijzigen.'}</p>
        {!pending && <B kind="primary" onClick={verify}>Verifieer je restaurant</B>}
      </div>
    </Box>
  );
  const statusClaim = () => (
    <Box cls="locked">
      <div className="pad stack">
        <Clock3 size={28} />
        <h2>Je aanvraag is in controle</h2>
        <p>We controleren je aanvraag binnen 2 werkdagen. Je krijgt de uitslag per e-mail.</p>
        <B onClick={() => setDlg('contact')}>Contact</B>
      </div>
    </Box>
  );
  const noMenu = () => (
    <EmptyState i={BookOpen} h="Je pagina is verborgen"
      t={`Je menu ontbreekt. Voeg minstens ${menuProgress?.minimum ?? 5} gerechten toe zodat gasten je kunnen vinden${menuProgress ? ` (nu ${menuProgress.count})` : ''}.`}
      b="Menu toevoegen" fn={() => go('upload')} />
  );
  const upgrade = () => (
    <Box cls="procard">
      <div className="pad stack">
        <div className="split"><h2>Owner Pro</h2><Tag t="warm">Pro</Tag></div>
        <p>Zie waar gasten op zoeken en vergelijk je positie met die van andere restaurants.</p>
        <B onClick={proOpen}>Bekijk Owner Pro<ArrowRight /></B>
      </div>
    </Box>
  );
  const pro = (node: ReactNode) => (r ? <ProGate restaurantId={r.id} enforced>{node}</ProGate> : null);
  const verified = (node: ReactNode) => (isVerified ? node : gated());
  const serviceOf = (k: string) => CONTENT.find(c => c[0] === k) ?? [k, titleOf(k), ''];
  const linkRow = (k: string, I?: typeof House) => {
    if (!allowed(k)) return null;
    const x = serviceOf(k);
    return <Row key={k} i={I} label={x[1]} action={() => go(k)} tail={x[3] && !isPro ? <Tag>Pro</Tag> : undefined} />;
  };
  const tabs = (list: [string, string][], value = key) => <TabsBar list={list.filter(([k]) => allowed(k))} value={value} set={(k) => go(k)} />;
  const ownerOnly = () => (
    <Box cls="locked">
      <div className="pad stack">
        <LockKeyhole size={28} />
        <h2>Dit beheert de eigenaar</h2>
        <p>Als teamlid werk je aan Mijn pagina, Gasten en Resultaat. Betalingen, Owner Pro en het team regelt de eigenaar van {r?.name ?? 'dit restaurant'}.</p>
        <B kind="primary" onClick={() => go('vandaag')}>Naar Vandaag</B>
      </div>
    </Box>
  );
  const grade = (all = false) => {
    const done = tasks.filter(t => t.done).length;
    const score = Math.round((done * 100) / tasks.length);
    return (
      <Box title="Paginascore" extra={<b className="grade">{score}%</b>}>
        <div className="inner">
          <div className="track"><span style={{ width: score + '%' }} /></div>
          <p>{done} van {tasks.length} taken afgerond</p>
          {tasks.filter(t => all || !t.done).slice(0, all ? undefined : 3).map(t => (
            <Row key={t.id} i={t.done ? CircleCheck : Circle} label={t.label} desc={t.done ? 'Afgerond' : null} action={() => openTask(t)} />
          ))}
          {!all && <To onClick={() => go('score')}>Alle taken bekijken</To>}
        </div>
      </Box>
    );
  };
  const image = (w: number) => (r?.images?.[0] ? optimizedImage(r.images[0], { width: w }) : null);

  // ---------- Vandaag ----------
  const firstUnanswered = reviews.find(x => !x.owner_response);
  const next: [string, string, string, () => void] = firstUnanswered
    ? [unansweredReviews === 1 ? 'Je hebt één nieuwe review' : `Je hebt ${unansweredReviews} nieuwe reviews`,
      `${firstUnanswered.profile?.name?.split(' ')[0] || 'Een gast'} wacht op je antwoord.`, 'Beantwoord review',
      () => setReplyTo(firstUnanswered)]
    : suggestedDishCount > 0
      ? ['Klopt dit gerecht nog?', `${suggestedDishCount === 1 ? 'Eén gerecht staat' : suggestedDishCount + ' gerechten staan'} klaar om te bevestigen.`, 'Bekijk gerecht', () => go('pagina')]
      : (r?.images?.length ?? 0) < 3
        ? ['Laat je restaurant zien', 'Voeg een foto toe aan je pagina.', 'Voeg foto toe', () => go('fotos')]
        : ['Je bent bij', 'Bekijk hoe gasten je restaurant hebben gevonden.', 'Bekijk resultaat', () => go('resultaat')];
  const uitgelicht = packageLines.find(l => l.title.startsWith('Uitgelicht') && l.status !== 'mislukt');
  const paidLabel = () => (
    <div className="paidLabel">
      <Tag t="warm">Betaald</Tag>
      <Link className="link" to="/betaalde-plekken">Waarom zie ik dit?</Link>
    </div>
  );
  const todayScreen = () => {
    if (key === 'score') return <div className="narrow"><h1 className="sr-only">Paginascore</h1><To onClick={() => go('vandaag')}>Vandaag</To>{grade(true)}</div>;
    return (
      <>
        <Heading title="Vandaag" sub={today()}>{status()}</Heading>
        {searchParams.get('welcome') === '1' && r && (
          <Box><div className="pad stack"><h2>Welkom, je beheert nu {r.name}.</h2><p>Loop de taken hieronder na, dan zien gasten meteen de juiste informatie.</p></div></Box>
        )}
        {pending ? statusClaim() : !isVerified ? gated() : hidden ? noMenu() : (
          <div className="todaygrid">
            <div className="stack">
              <div className="brief">
                <div className="stack">
                  <div className="kicker"><CheckCircle2 size={17} />Je volgende stap</div>
                  <h2>{next[0]}</h2>
                  <p>{next[1]}</p>
                  <B kind="primary" onClick={next[3]}>{next[2]}<ArrowRight /></B>
                </div>
                {image(480) && <img src={image(480)!} alt="" width={240} height={240} />}
              </div>
              <Box title="Je bereik" extra={<small>Afgelopen 30 dagen</small>}>
                <div className="inner">
                  <div className="report">
                    {([['Vertoningen', analytics?.impressions], ['Klikken naar je site', analytics?.websiteClicks], ['Klikken op Reserveren', analytics?.reservationClicks]] as [string, number | undefined][]).map(([l, n]) => (
                      <div key={l}><strong>{num(n)}</strong><small>{l}</small></div>
                    ))}
                  </div>
                  <To onClick={() => go('resultaat')}>Alle cijfers bekijken</To>
                </div>
              </Box>
              <Box title="Laatste reviews" extra={<To onClick={() => go('gasten')}>Bekijk alle</To>}>
                {reviews.length === 0
                  ? <div className="inner"><p>Nog geen reviews. Deel je pagina met gasten, reviews helpen je hoger in de resultaten.</p></div>
                  : reviews.slice(0, 3).map(rv => <ReviewItem key={rv.id} review={rv} canRespond={isVerified} onReply={setReplyTo} />)}
              </Box>
            </div>
            <div className="stack">
              {grade()}
              <Box title="Je zichtbaarheid">
                <div className="inner">
                  <Row i={Layers3} label={isPro ? 'Owner Pro' : 'Gratis'}
                    desc={uitgelicht ? 'Ook actief · ' + uitgelicht.title : 'Bekijk je pakket en functies'} action={() => go('zichtbaarheid')} />
                  {uitgelicht && paidLabel()}
                  {!isPro && <To onClick={proOpen}>Ontdek Owner Pro</To>}
                </div>
              </Box>
              <Box title="Je restaurant">
                <div className="inner">
                  {r && <Photo src={image(160)} name={r.name} line={`${r.address ?? ''}${cityName ? ' · ' + cityName : ''}`} />}
                  <button className="link" type="button" onClick={() => setDlg('pagina')}>Bekijk je pagina</button>
                </div>
              </Box>
            </div>
          </div>
        )}
      </>
    );
  };

  // ---------- Mijn pagina ----------
  const toggles = r && (
    <Box title="Faciliteiten">
      <div className="inner">
        {([
          ['is_fully_halal', 'Volledig halal', 'Alle gerechten zijn halal', ['Restaurant als halal gemarkeerd, alle gerechten bijgewerkt', 'Halal-markering verwijderd'], markDishes({ is_halal: true })],
          ['is_fully_vegetarian', 'Volledig vegetarisch', 'Alle gerechten zijn vegetarisch', ['Restaurant als vegetarisch gemarkeerd', 'Vegetarisch-markering verwijderd'], markDishes({ is_vegetarian: true })],
          ['is_fully_vegan', 'Volledig veganistisch', 'Alle gerechten zijn veganistisch', ['Restaurant als veganistisch gemarkeerd', 'Veganistisch-markering verwijderd'], markDishes({ is_vegan: true, is_vegetarian: true })],
          ['has_terrace', 'Terras', 'Gasten kunnen buiten zitten', ['Terras aangezet', 'Terras uitgezet']],
          ['has_delivery', 'Bezorgen', 'Je bezorgt aan huis', ['Bezorgen aangezet', 'Bezorgen uitgezet']],
          ['has_takeaway', 'Afhalen', 'Gasten kunnen bestellen om mee te nemen', ['Afhalen aangezet', 'Afhalen uitgezet']],
        ] as [string, string, string, [string, string], (() => Promise<unknown>)?][]).map(([col, t, d, labels, extra]) => (
          <label key={col} className="check" title={d}>
            <input type="checkbox" checked={!!r[col]} onChange={e => saveToggle(col, e.target.checked, labels, extra)} />
            {t}
          </label>
        ))}
      </div>
    </Box>
  );
  const pageService = (k: string): ReactNode => {
    if (!r) return null;
    switch (k) {
      case 'profiel':
        return verified(<>
          <ContactDetailsEditor restaurantId={r.id} restaurantName={r.name} phone={r.phone ?? null} websiteUrl={r.website_url ?? null} address={r.address ?? null}
            onSaved={(n) => patchR({ ...n })} onAddressSaved={(address) => patchR({ address })} />
          <BasicInfoEditor restaurantId={r.id} currentName={r.name} currentOpeningHours={r.opening_hours}
            onHoursSaved={(opening_hours) => patchR({ opening_hours })} />
        </>);
      case 'tijden':
        return <>
          {isVerified && <BasicInfoEditor restaurantId={r.id} currentName={r.name} currentOpeningHours={r.opening_hours}
            onHoursSaved={(opening_hours) => patchR({ opening_hours })} />}
          <Box title="Afwijkende dagen"><div className="inner"><OpeningHoursExceptions restaurantId={r.id} /></div></Box>
        </>;
      case 'fotos':
        return verified(<Box title="Foto’s"><div className="inner">
          <p>{r.images?.length ? 'Vervang of vul je foto’s aan. Met 3 of meer foto’s word je vaker aangeklikt.' : 'Je pagina heeft nog geen foto. Restaurants met een foto staan hoger in de lijst van je stad.'}</p>
          <RestaurantImageUpload restaurantId={r.id} restaurantName={r.name} existingImages={r.images || []} onImagesUpdate={() => toast.success('Foto’s opgeslagen')} />
        </div></Box>);
      case 'sociaal':
        return verified(<SocialLinksManager restaurantId={r.id} instagramUrl={r.instagram_url || ''} tiktokUrl={r.tiktok_url || ''}
          onUpdate={(ig, tk) => patchR({ instagram_url: ig, tiktok_url: tk })} />);
      case 'faciliteiten': return toggles;
      case 'parkeren': return <ParkingEditor restaurantId={r.id} />;
      case 'talen': return verified(pro(<MultiLanguageProfile restaurantId={r.id} defaultName={r.name} />));
      case 'upload': return <OwnerMenuUpload restaurantId={r.id} restaurantName={r.name} />;
      case 'simulatie': return verified(<SimulationMode restaurantId={r.id} priceLevel={r.price_level ?? null} tags={[...(r.ambience_tags ?? []), ...(r.cuisines ?? [])]} />);
      case 'gerechten': return <>
        <DishConfirmation restaurantId={r.id} restaurantName={r.name} menuVersion={menuEdits} onMenuItemsChanged={() => setDishPriceEdits(n => n + 1)} />
        <MenuItemsManager key={dishPriceEdits} restaurantId={r.id} restaurantName={r.name} onUpdate={() => setMenuEdits(n => n + 1)} />
      </>;
    }
    return null;
  };
  const myPage = () => (
    <>
      <Heading title="Mijn pagina">
        <button className="link" type="button" onClick={() => setDlg('pagina')}>Voorbeeld bekijken</button>
      </Heading>
      {tabs(SUBNAV.pagina)}
      {!r ? null : key === 'pagina' ? (
        <div className="gridtwo">
          <div className="stack">
            {hidden && noMenu()}
            <BekendOm restaurantId={r.id} isPro={isPro} onMore={proOpen} />
          </div>
          <Box title="Menu beheren">
              <div className="inner">
                {linkRow('gerechten', Utensils)}
                {linkRow('upload', BookOpen)}
                {linkRow('simulatie', ChartSpline)}
                {web && <Row i={BookOpen} label="Menuservice" action={() => navigate('/voor-restaurants/pakketten?slug=' + encodeURIComponent(r.slug))} />}
              </div>
            </Box>
        </div>
      ) : key === 'gegevens' ? (
        <div className="gridtwo">
          <div className="stack">
            <Box title="Profiel">
              <div className="inner">
                {(['profiel', 'tijden', 'sociaal', 'faciliteiten', 'parkeren', 'talen'] as const).map(k => linkRow(k))}
              </div>
            </Box>
            <p className="note">Tags zoals Vegan of Romantisch beheer je bij <button className="link" type="button" onClick={() => go('zichtbaarheid')}>Zichtbaarheid</button>. Je reserveringsknop stel je in bij <button className="link" type="button" onClick={() => go('reserveren')}>Reserveren</button>.</p>
          </div>
          <div className="stack">
            <PagePreviewCard slug={r.slug} name={r.name} cityName={cityName} cuisines={r.cuisines} tags={r.ambience_tags} images={r.images}
              rating={Number(r.rating)} reviewCount={r.review_count} openingHours={r.opening_hours} phone={r.phone} reservationUrl={r.reservation_url} isActive={!!r.is_active} />
          </div>
        </div>
      ) : (
        <div className="narrow stack">{pageService(key)}</div>
      )}
    </>
  );

  // ---------- Gasten ----------
  const guestService = (k: string): ReactNode => {
    if (!r) return null;
    switch (k) {
      case 'analyse': return reviews.length ? <ReviewIntelligence reviews={reviews} onApplyTemplate={(id, text) => respondToReview(id, text)} /> : <p>Nog geen reviews om te analyseren.</p>;
      case 'sjablonen': return verified(pro(<ResponseTemplatesManager restaurantId={r.id} />));
      case 'prive': return verified(<>
        <p>Met een QR-code op tafel of de rekening geven gasten direct feedback. Positieve gasten sturen we door naar je pagina, kritiek komt alleen bij jou binnen.</p>
        {pro(<QRCodeGenerator restaurantSlug={r.slug} restaurantName={r.name} />)}
        <ProGate restaurantId={r.id} showBadge={false}><InternalFeedbackInbox restaurantId={r.id} /></ProGate>
      </>);
      case 'reserveren': return <>
        <Box><div className="inner">
          <label className="check">
            <input type="checkbox" checked={!!r.accepts_reservations} onChange={e => saveToggle('accepts_reservations', e.target.checked, ['Reserveringen aangezet', 'Reserveringen uitgezet'])} />
            Je neemt reserveringen aan
          </label>
          <small>Uit: de Reserveren-knop verdwijnt van je pagina.</small>
        </div></Box>
        <ReservationLinkManager restaurantId={r.id} reservationUrl={r.reservation_url || ''} hasWebsite={!!r.website_url}
          onUpdate={(url) => patchR({ reservation_url: url, accepts_reservations: !!url })}
          onOpenIntegrations={() => go('zenchef')} />
        {isVerified && <ReservationStatsCard restaurantId={r.id} />}
      </>;
      case 'zenchef': return verified(<ReservationIntegrations restaurantId={r.id} />);
      case 'codes': return <PromoCodesManager restaurantId={r.id} />;
      case 'deals': return verified(pro(<DealsManager restaurantId={r.id} />));
      case 'stempelkaart': return pro(<LoyaltyProgramManager restaurantId={r.id} />);
      case 'samen': return pro(<CrossPromotionManager restaurantId={r.id} />);
      case 'deel': return pro(<SocialPostGenerator restaurantName={r.name} />);
    }
    return null;
  };
  const guests = () => (
    <>
      <Heading title="Gasten" />
      {tabs(SUBNAV.gasten)}
      {key === 'gasten' ? (
        <div className="gridtwo">
          <Box title="Reviews" extra={<Tag t={unansweredReviews ? 'ochre' : 'green'}>{unansweredReviews ? `${unansweredReviews} onbeantwoord` : 'Alles beantwoord'}</Tag>}>
            {reviews.length === 0 ? <div className="inner"><p>Nog geen reviews. Deel je pagina met gasten.</p></div> : (
              <>
                {[...reviews].sort((a, b) => Number(!!a.owner_response) - Number(!!b.owner_response)).slice(0, reviewLimit)
                  .map(rv => <ReviewItem key={rv.id} review={rv} full canRespond={isVerified} onReply={setReplyTo} />)}
                {reviews.length > reviewLimit && <div className="inner"><B onClick={() => setReviewLimit(n => n + 10)}>Toon meer ({reviews.length - reviewLimit})</B></div>}
              </>
            )}
          </Box>
          <Box title="Meer met reviews">
            <div className="inner">
              {linkRow('analyse', ChartSpline)}
              {linkRow('sjablonen', MessageSquareText)}
              {linkRow('prive', QrCode)}
            </div>
          </Box>
        </div>
      ) : key === 'terug' ? (
        <Box title="Gasten laten terugkomen">
          <div className="inner">{CONTENT.slice(15, 20).map(x => linkRow(x[0]))}</div>
        </Box>
      ) : (
        <div className="narrow stack">{guestService(key)}</div>
      )}
    </>
  );

  // ---------- Resultaat ----------
  const stats: [string, number | string | undefined][] = [
    ['Vertoningen', analytics?.impressions],
    ['Paginaweergaven', analytics?.totalViews],
    ['Klikken naar je site', analytics?.websiteClicks],
    ['Klikken op Reserveren', analytics?.reservationClicks],
    ['Route opvragen', analytics?.routeClicks],
    ['Telefoon', analytics?.phoneClicks],
    ['Alle klikken', analytics?.totalClicks],
    ['Klikken per weergave', (() => { const p = safePercent(analytics?.totalClicks ?? 0, analytics?.totalViews ?? 0); return p === null ? undefined : `${p.toLocaleString('nl-NL')}%`; })()],
  ];
  const analysis = (j: number): ReactNode => {
    if (!r) return null;
    const list: (() => ReactNode)[] = [
      () => <AnalyticsTab analytics={analytics} restaurant={r as never} reviews={reviews} />,
      () => <SearchRanking restaurantId={r.id} restaurantName={r.name} />,
      () => <OwnerFunnel restaurantId={r.id} />,
      () => <SearchTermHeatmap restaurantId={r.id} />,
      () => <SearchRanking restaurantId={r.id} restaurantName={r.name} />,
      () => <ProGrowthInsights restaurantId={r.id} />,
      () => <CompetitorBenchmark restaurantId={r.id} cityId={r.city_id} cuisines={r.cuisines || []} rating={Number(r.rating)} reviewCount={r.review_count} />,
      () => <FunnelAnomalies restaurantId={r.id} />,
      () => <WeeklyRecommendations restaurantId={r.id} />,
      () => <ChannelAttribution restaurantId={r.id} />,
      () => <HistoricalBenchmark restaurantId={r.id} />,
      () => <BestTimeToPost restaurantId={r.id} />,
      () => <DishAnalytics restaurantId={r.id} restaurantName={r.name} />,
      () => <OptimizationDashboard restaurantId={r.id} restaurantName={r.name} />,
      () => <NeighborhoodAnalysis competitors={competitors} myRating={r.rating} myReviewCount={r.review_count} myName={r.name} />,
      () => <CompetitorBenchmark restaurantId={r.id} cityId={r.city_id} cuisines={r.cuisines || []} rating={Number(r.rating)} reviewCount={r.review_count} />,
      () => <LostToCompetitor restaurantId={r.id} />,
      () => <PeakHoursInsight peakHours={peakHours} peakDays={peakDays} />,
      () => <PromotionROI promotions={promotionROI} />,
    ];
    // The first screen holds the eight basic numbers every owner has; the rest is Pro depth.
    return verified(isPro || j === 0 ? list[j]?.() : upgrade());
  };
  const result = () => {
    const rows = (a: number, b: number) => ANALYTICS.slice(a, b).map(([l, t], j) => !allowed('analyse-' + (j + a)) ? null : (
      <Row key={l} label={l} desc={t} action={() => go('analyse-' + (j + a))} tail={isPro || j + a === 0 ? <ChevronRight /> : <Tag>Pro</Tag>} />
    ));
    const analytic = key.startsWith('analyse-') ? Number(key.slice(8)) : null;
    return (
      <>
        <Heading title="Resultaat" sub="Afgelopen 30 dagen">
          {isPro && r ? <InsightsExportButton restaurantId={r.id} restaurantName={r.name} /> : <Tag>Gratis overzicht</Tag>}
        </Heading>
        {tabs(SUBNAV.resultaat)}
        {!isVerified ? gated() : analytic !== null && ANALYTICS[analytic] ? (
          <div className="stack">
            <Box title={ANALYTICS[analytic][0]} extra={<Tag>{isPro || analytic === 0 ? (analytic === 0 ? 'Gratis' : 'Pro') : 'Pro'}</Tag>}>
              <div className="pad stack">
                <p>{ANALYTICS[analytic][1]}</p>
                {analysis(analytic)}
                <To onClick={() => go(analytic < 14 ? 'bezoekers' : 'markt')}>Terug naar de analyses</To>
              </div>
            </Box>
          </div>
        ) : key === 'export' ? (
          <div className="narrow stack">{isPro && r ? <InsightsExportButton restaurantId={r.id} restaurantName={r.name} /> : upgrade()}</div>
        ) : (
          <>
            {key === 'resultaat' && (
              <div className="answerblock">
                <div>
                  <div className="kicker"><MousePointerClick size={17} />Zo vonden gasten je</div>
                  <h2>Je verscheen <em>{num(analytics?.impressions ?? 0)} keer</em> in beeld.</h2>
                  <p>Gasten klikten <b>{num(analytics?.websiteClicks ?? 0)} keer</b> naar je website en <b>{num(analytics?.reservationClicks ?? 0)} keer</b> op Reserveren.</p>
                </div>
                <div className="noteinfo">
                  <Info />
                  <p>Een klik laat interesse zien. We weten niet of iemand ook heeft gereserveerd.</p>
                </div>
              </div>
            )}
            <div className="gridtwo">
              {key === 'resultaat' ? (
                <Box title="Alle cijfers">
                  <div className="inner">
                    <Lines rows={stats.map(([l, v]) => [l, typeof v === 'number' ? num(v) : v ?? '—'])} />
                    <To onClick={() => go('reserveren')}>Je reserveringslink bekijken</To>
                  </div>
                </Box>
              ) : (
                <Box title={key === 'bezoekers' ? 'Bezoekers en gerechten' : 'Markt'} extra={<Tag>Pro</Tag>}>
                  <div className="inner">{key === 'bezoekers' ? rows(0, 14) : rows(14, 19)}</div>
                </Box>
              )}
              <div className="stack">
                {!isPro && upgrade()}
                {key === 'resultaat' && (
                  <Box title={isPro ? 'Je analyses' : 'Pro uitproberen'}>
                    <div className="inner">
                      {rows(1, 2)}
                      {rows(3, 4)}
                      {rows(14, 15)}
                      <To onClick={() => go('bezoekers')}>Alle analyses</To>
                    </div>
                  </Box>
                )}
                {isPro && (
                  <Box title="Meer inzicht">
                    <div className="inner">
                      <To onClick={() => go(key === 'markt' ? 'bezoekers' : 'markt')}>{key === 'markt' ? 'Bezoekers en gerechten' : 'Markt'}</To>
                      {linkRow('rapport', ChartSpline)}
                    </div>
                  </Box>
                )}
              </div>
            </div>
          </>
        )}
      </>
    );
  };

  // ---------- Zichtbaarheid ----------
  const visibilityService = (k: string): ReactNode => {
    if (!r) return null;
    switch (k) {
      case 'facturen': return <><PackagesSummary restaurantId={r.id} isPro={isPro} onExplore={() => go(web ? 'aanbod' : 'zichtbaarheid')} /><InvoicesTab /></>;
      case 'test': return verified(<TestVisitRequest restaurantId={r.id} />);
      case 'kalender': return verified(<>
        {web && <p>Een proeverij, kerstmenu of live muziek komt in de eventlijst van je stad en op je pagina, voor €5 per maand per evenement, excl. btw.</p>}
        <OwnerEventsManager restaurantId={r.id} restaurantName={r.name} />
        <EventsCalendarView restaurantId={r.id} />
      </>);
      case 'rapport': return <PaidPlacementReport restaurantId={r.id} />;
      // Not Pro: the buy card (Stripe on the web, App Store or Google Play in the apps).
      // Pro in the apps: manage it in the store; the Stripe card only knows web subscriptions.
      case 'pro': return !isPro ? <UpgradeToProCard restaurantId={r.id} />
        : web ? <ProSubscriptionCard />
        : <B onClick={openPortal}>Abonnement beheren</B>;
      case 'tag-aanvraag': return <TagRequestForm restaurantId={r.id} />;
      case 'collecties': return verified(<OwnerCollectionStatus restaurantId={r.id} restaurantSlug={r.slug} restaurantName={r.name} onGo={(id: string) => go(resolveKey(id))} />);
    }
    return null;
  };
  const visibility = () => (
    <>
      <Heading title="Zichtbaarheid" sub={r?.name}>{status()}</Heading>
      {pending ? statusClaim() : !r ? null : (
        <>
          {/* A web-only link lands on Overzicht in the apps, so Overzicht is the active tab. */}
          {tabs(SUBNAV.zichtbaarheid.filter(x => web || x[0] !== 'aanbod'), !web && needsWeb(key) ? 'zichtbaarheid' : key)}
          {key === 'zichtbaarheid' || (!web && needsWeb(key)) ? (
            <div className="gridtwo visibility">
              <div className="stack">
                <MyPackagesCard restaurantId={r.id} restaurantSlug={r.slug} restaurantName={r.name} />
                <Box title="Mijn onderdelen">
                  <div className="inner">
                    {linkRow('collecties', Bookmark)}
                    {linkRow('kalender', CalendarDays)}
                    {linkRow('facturen', ReceiptText)}
                    {web && <Row i={BookOpen} label="Menuservice" desc={packageLines.some(l => l.title === 'Menuservice') ? 'Actief' : 'Niet actief'} action={() => navigate('/voor-restaurants/pakketten?slug=' + encodeURIComponent(r.slug))} />}
                    {web && linkRow('test', ShieldCheck)}
                    {web && linkRow('tag-aanvraag', TagIcon)}
                  </div>
                </Box>
              </div>
              <div className="stack">
                {web ? (
                  <>
                    <UitgelichtOffers restaurantSlug={r.slug} cityName={cityName} />
                    <B kind="outline" onClick={() => go('aanbod')}>Alle pakketten en diensten<ArrowRight /></B>
                  </>
                ) : (
                  <>
                    {!isPro && upgrade()}
                    {sellsProInApp() && <B onClick={restore}>Aankopen herstellen</B>}
                    <Box title="Tags">
                      <div className="inner">
                        <p>Met tags verschijn je bij filters zoals Vegan of Romantisch.</p>
                        <TagManager restaurant={r as never} onUpdate={(u) => setSelectedRestaurant(u)} />
                      </div>
                    </Box>
                  </>
                )}
              </div>
            </div>
          ) : key === 'aanbod' ? (
            <div className="gridtwo">
              <div className="stack">
                {isVerified ? <SpotlightBooking restaurantId={r.id} cityId={r.city_id ?? null} /> : gated()}
                {isVerified ? <RoutingSlotsManager restaurantId={r.id} cityId={r.city_id ?? null} /> : null}
                <NewsletterPlacement restaurantId={r.id} restaurantName={r.name} />
              </div>
              <div className="stack">
                <Box title="Tags">
                  <div className="inner">
                    <p>Met tags verschijn je bij filters zoals Vegan of Romantisch. Eén tag is gratis, extra tags kosten {euroCents(PRICES.tag)} per maand excl. btw.</p>
                    <TagManager restaurant={r as never} onUpdate={(u) => setSelectedRestaurant(u)} />
                  </div>
                </Box>
                {!isPro && <UpgradeToProCard restaurantId={r.id} />}
              </div>
            </div>
          ) : (
            <div className="narrow stack">{visibilityService(key)}</div>
          )}
        </>
      )}
    </>
  );

  // ---------- Instellingen ----------
  const settingsService = (k: string): ReactNode => {
    switch (k) {
      case 'account': return <AccountSettings onNameSaved={(n) => setOwnerFull(n)} />;
      case 'meldingen': return <><WeeklyReportToggle /><AnomalyAlertToggle isPro={isPro} /><EventReportToggle /></>;
      case 'team': return r ? verified(pro(<TeamMembersManager restaurantId={r.id} />)) : null;
    }
    return null;
  };
  const settings = () => (
    <div className="narrow">
      <Heading title="Instellingen" />
      <Box>
        <div className="inner">
          {linkRow('account', UserRound)}
          {linkRow('meldingen', Bell)}
          {linkRow('team', Users)}
          {linkRow('facturen', ReceiptText)}
          <Row i={dark ? Sun : Moon} label={dark ? 'Lichte modus' : 'Donkere modus'} action={() => setTheme(dark ? 'light' : 'dark')} />
        </div>
      </Box>
    </div>
  );

  const detail = (back: string, backLabel: string, body: ReactNode) => (
    <div className="narrow stack">
      <To onClick={() => go(back)}>{backLabel}</To>
      <Heading title={titleOf(key)} sub={serviceOf(key)[2]} />
      {body}
    </div>
  );
  const screen = (): ReactNode => {
    if (!allowed(key)) return <div className="narrow stack"><Heading title={titleOf(key)} />{ownerOnly()}</div>;
    if (key === 'instellingen') return settings();
    if (['account', 'meldingen', 'team'].includes(key)) return detail('instellingen', 'Instellingen', settingsService(key));
    if (area === 'vandaag') return todayScreen();
    if (area === 'pagina') return ['pagina', 'gegevens', 'fotos'].includes(key) ? myPage() : detail('gegevens', 'Mijn pagina', pageService(key));
    if (area === 'gasten') {
      if (key === 'gasten' || key === 'terug') return guests();
      if (key === 'prive' || key === 'reserveren') return <><Heading title="Gasten" />{tabs(SUBNAV.gasten)}<div className="narrow stack">{guestService(key)}</div></>;
      return detail('gasten', 'Gasten', guestService(key));
    }
    if (area === 'resultaat') return result();
    if (['zichtbaarheid', 'aanbod', 'rapport', 'facturen'].includes(key) || (!web && needsWeb(key))) return visibility();
    return detail('zichtbaarheid', 'Zichtbaarheid', visibilityService(key));
  };

  // ---------- Alle functies (hamburger and Cmd+K share this list) ----------
  const click = (sel: string) => () => { setDlg(null); setTimeout(() => document.querySelector<HTMLButtonElement>(sel)?.click(), 50); };
  const utility: Act[] = [
    ['help', 'Hulp en sneltoetsen', () => setDlg('hulp')],
    ['bel', 'Meldingen bekijken', click('.eig .belslot button')],
    ...(restaurants.length > 1 ? [['rest', 'Wissel restaurant', () => setDlg('restaurants')] as Act] : []),
    ...(isVerified ? [['page', 'Bekijk je pagina', () => setDlg('pagina')] as Act, ['deel-pagina', 'Pagina delen', click('.eig .shareslot button')] as Act] : []),
    ['claim', 'Restaurant claimen', () => navigate('/claim')],
    ['aanmelden', 'Voeg restaurant toe', () => navigate('/add-restaurant')],
    ['zoeken', 'Open zoekpagina', () => navigate('/search')],
    ...(sellsProInApp() ? [['restore', 'Aankopen herstellen', () => { setDlg(null); restore(); }] as Act] : []),
  ];
  const groups: [string, [string, string, string?, boolean?][]][] = [
    ['Dashboard', PAGES.map(([k, l]) => [k, l] as [string, string])],
    ['Mijn pagina', CONTENT.slice(0, 10)],
    ['Gasten', CONTENT.slice(10, 20)],
    ['Instellingen', CONTENT.slice(20, 23)],
    ['Zichtbaarheid', CONTENT.slice(23)],
    ['Snel naar', OTHER],
    ['Resultaat', ANALYTICS.map(([l, t], j) => ['analyse-' + j, l, t, j > 0] as [string, string, string, boolean])],
  ];
  const searchMenu = () => (
    <Command label="Alle functies" className="command">
      <CommandInput autoFocus placeholder="Zoek een functie…" aria-label="Zoek een functie" />
      <CommandList>
        <CommandEmpty>Geen functie gevonden. Probeer een ander woord.</CommandEmpty>
        <CommandGroup heading="Direct openen">
          {utility.map(([k, l, fn]) => (
            <CommandItem key={k} value={[l, KEYWORDS[k] ?? ''].join(' ')} onSelect={fn}>
              <span>{l}</span><ChevronRight size={16} />
            </CommandItem>
          ))}
        </CommandGroup>
        {groups.map(([g, items]) => (
          <CommandGroup heading={g} key={g}>
            {items.filter(([k]) => (web || !needsWeb(k)) && allowed(k)).map(([k, l, t, pr]) => (
              <CommandItem key={k} value={[l, KEYWORDS[k], g, t ?? ''].join(' ')} onSelect={() => go(k)}>
                <span>{l}</span>
                {pr && !isPro ? <Tag>Pro</Tag> : <ChevronRight size={16} />}
              </CommandItem>
            ))}
          </CommandGroup>
        ))}
        {restaurants.length > 1 && (
          <CommandGroup heading="Je restaurants">
            {restaurants.map(x => (
              <CommandItem key={x.id} value={'restaurant ' + x.name} onSelect={() => { setSelectedRestaurant(x); setDlg(null); }}>
                <span>{x.name}</span>{x.id === r?.id ? <CircleCheck size={16} /> : <ChevronRight size={16} />}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </Command>
  );

  // ---------- shell ----------
  const nav = () => (
    <nav className="major" aria-label="Hoofdnavigatie">
      {PAGES.filter(([k]) => allowed(k)).map(([k, l]) => {
        const I = NAV_ICONS[k];
        return (
          <button key={k} type="button" aria-current={area === k ? 'page' : undefined} onClick={() => go(k)}>
            <I size={21} />
            <span>{l}</span>
            {k === 'gasten' && isVerified && unansweredReviews > 0 && <b>{unansweredReviews}</b>}
          </button>
        );
      })}
    </nav>
  );
  const chooser = () => (
    <button type="button" title="Wissel restaurant" className="chooser" onClick={() => setDlg('restaurants')}>
      {image(96) ? <img alt="" src={image(96)!} /> : <span className="noimg" aria-hidden="true" />}
      <span>
        {r?.name ?? 'Kies restaurant'}
        <small>{restaurants.length > 1 ? `${restaurants.length} restaurants` : cityName}</small>
      </span>
      <ChevronsUpDown size={16} />
    </button>
  );
  const initials = (ownerFull ?? '').split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(s => s[0]?.toUpperCase()).join('');
  const sheet = (open: boolean, title: string, cls: string, body: ReactNode) => (
    <Sheet open={open} onOpenChange={v => !v && setDlg(null)}>
      <SheetContent aria-describedby={undefined} className={'eig panel sheet ' + cls}>
        <SheetTitle className="ptitle">{title}</SheetTitle>
        {body}
      </SheetContent>
    </Sheet>
  );
  const dialog = (open: boolean, title: string, cls: string, body: ReactNode) => (
    <Dialog open={open} onOpenChange={v => !v && setDlg(null)}>
      <DialogContent aria-describedby={undefined} className={'eig panel ' + cls}>
        <DialogTitle className="ptitle">{title}</DialogTitle>
        {body}
      </DialogContent>
    </Dialog>
  );

  return (
    <div className="eig">
      <SEOHead title={titleOf(key) + ' | Dishloopr'} description="Beheer je restaurant op Dishloopr." noindex />
      <a href="#owner-main" className="skip-link">Direct naar inhoud</a>
      <div className="dashboard">
        <aside>
          {logo}
          {chooser()}
          {nav()}
          <div className="sidetail">
            <Row i={HelpCircle} label="Hulp nodig?" action={() => setDlg('hulp')} />
            <Row i={Settings} label="Instellingen" active={area === 'instellingen'} action={() => go('instellingen')} />
            <button type="button" className="user" onClick={() => go('account')}>
              <b>{initials || '?'}</b>
              <span>{ownerFull ?? 'Account'}<small>{permsLoading ? '\u00a0' : team ? 'Teamlid' : isVerified ? 'Eigenaar' : 'Beperkte toegang'}</small></span>
              <ChevronRight size={17} />
            </button>
          </div>
        </aside>
        <div className="work">
          <header className="dashhead">
            <div className="mobile">{chooser()}</div>
            <button type="button" className="quick desktop" onClick={() => setDlg('zoek')}>
              <Search size={17} />
              Zoek een functie<kbd>⌘ K</kbd>
            </button>
            <div className="actions">
              {isVerified && r && (
                <div className="actions desktop">
                  <B kind="plain" i={Eye} onClick={() => setDlg('pagina')}>Bekijk pagina</B>
                  <span className="shareslot"><QuickShareMenu restaurantSlug={r.slug} restaurantName={r.name} address={r.address} /></span>
                </div>
              )}
              <span className="belslot"><NotificationBell /></span>
              <Icon title="Alle functies" i={Menu} onClick={() => setDlg('zoek')} />
            </div>
          </header>
          <main key={key + (r?.id ?? '')} id="owner-main" tabIndex={-1} className="innerwork">
            <PendingClaimCodes skip={pending ? selectedRestaurant?.id : undefined} />
            {!permsLoading && !isVerified && !['vandaag', 'zichtbaarheid', 'score'].includes(key) && (
              <div className="statusline">
                {status()}
                {pending
                  ? <button className="link" type="button" onClick={() => go('vandaag')}>Bekijk aanvraag</button>
                  : <button className="link" type="button" onClick={verify}>Verifieer je restaurant</button>}
              </div>
            )}
            {permsLoading ? <p role="status" className="pad">Je gegevens laden</p> : screen()}
          </main>
        </div>
        <div className="bottomnav">{nav()}</div>
      </div>

      {dialog(dlg === 'zoek', 'Alle functies', 'zoek', searchMenu())}
      {sheet(dlg === 'restaurants', 'Je restaurants', 'restaurants', (
        <div className="stack">
          {restaurants.map(x => (
            <Row key={x.id} i={Store} label={x.name} active={x.id === r?.id} action={() => { setSelectedRestaurant(x); setDlg(null); }}
              tail={x.id === r?.id ? <CircleCheck size={17} /> : undefined} />
          ))}
          <Row i={ShieldCheck} label="Restaurant claimen" action={() => navigate('/claim')} />
          <Row i={Store} label="Voeg restaurant toe" action={() => navigate('/add-restaurant')} />
        </div>
      ))}
      {r && dialog(dlg === 'pagina', 'Zo zien gasten je pagina', 'pagina', (
        <div className="stack">
          <PagePreviewCard slug={r.slug} name={r.name} cityName={cityName} cuisines={r.cuisines} tags={r.ambience_tags} images={r.images}
            rating={Number(r.rating)} reviewCount={r.review_count} openingHours={r.opening_hours} phone={r.phone} reservationUrl={r.reservation_url} isActive={!!r.is_active} />
          <Link className="b primary" to={`/restaurant/${r.slug}`} target="_blank" rel="noopener">Open je pagina<ArrowRight size={16} /></Link>
        </div>
      ))}
      {dialog(dlg === 'hulp', 'Hulp en sneltoetsen', 'hulp', (
        <>
          <Lines rows={[['Alle functies', '⌘ K of Ctrl K'], ['Keuze openen', 'Enter'], ['Sluiten', 'Esc'], ['Hulp', '?']]} />
          <Row label="Zoek een functie" i={Search} action={() => setDlg('zoek')} />
          <To onClick={() => setDlg('contact')}>Neem contact op</To>
        </>
      ))}
      {dialog(dlg === 'contact', 'Neem contact op', 'contact', <OwnerContactCard restaurantId={r?.id} restaurantName={r?.name} />)}
      {r && (
        <ReplyDialog review={replyTo} onClose={() => setReplyTo(null)} onRespond={respondToReview}
          restaurantId={r.id} restaurantName={r.name} isPro={isPro} onPro={() => { setReplyTo(null); proOpen(); }} />
      )}
    </div>
  );
}
