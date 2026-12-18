import { lazy, type ComponentType, type LazyExoticComponent, type ReactNode } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

/** What every admin section may need from the shell around it. */
export interface SectionContext {
  onNavigate: (section: string) => void;
  onOpenRestaurant: (restaurant: unknown) => void;
  onOpenUser: (user: unknown) => void;
  /** Something changed that other screens show: refresh badges and shared lists. */
  onChanged: () => void;
}

// Section components take different props; each call site below passes the right ones.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Lazy = LazyExoticComponent<ComponentType<any>> & { preload: () => Promise<unknown> };

/** A section component in its own chunk; `preload` fetches the chunk ahead of a click. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function part<M>(load: () => Promise<M>, pick: (m: M) => ComponentType<any>): Lazy {
  const C = lazy(() => load().then((m) => ({ default: pick(m) }))) as Lazy;
  C.preload = load;
  return C;
}

const P = {
  UsersList: part(() => import('./UsersList'), (m) => m.UsersList),
  SupportConversationsManager: part(() => import('./SupportConversationsManager'), (m) => m.SupportConversationsManager),
  TagRequestsQueue: part(() => import('./TagRequestsQueue'), (m) => m.TagRequestsQueue),
  EventReleaseQueue: part(() => import('./EventReleaseQueue'), (m) => m.EventReleaseQueue),
  RestaurantSuggestionsQueue: part(() => import('./RestaurantSuggestionsQueue'), (m) => m.RestaurantSuggestionsQueue),
  OptoutRequestsManager: part(() => import('./OptoutRequestsManager'), (m) => m.OptoutRequestsManager),
  ContactMessagesManager: part(() => import('./ContactMessagesManager'), (m) => m.ContactMessagesManager),
  PendingEditsQueue: part(() => import('./PendingEditsQueue'), (m) => m.PendingEditsQueue),
  PresaleManager: part(() => import('./PresaleManager'), (m) => m.PresaleManager),
  OutreachManager: part(() => import('./OutreachManager'), (m) => m.OutreachManager),
  KpiDashboard: part(() => import('./KpiDashboard'), (m) => m.KpiDashboard),
  RevenueDashboard: part(() => import('./RevenueDashboard'), (m) => m.RevenueDashboard),
  PackageOrdersManager: part(() => import('./PackageOrdersManager'), (m) => m.PackageOrdersManager),
  UserInsights: part(() => import('./UserInsights'), (m) => m.UserInsights),
  SearchAnalytics: part(() => import('./SearchAnalytics'), (m) => m.SearchAnalytics),
  SearchLogReport: part(() => import('./SearchLogReport'), (m) => m.SearchLogReport),
  GeographicCoverage: part(() => import('./GeographicCoverage'), (m) => m.GeographicCoverage),
  ChurnRiskDashboard: part(() => import('./ChurnRiskDashboard'), (m) => m.ChurnRiskDashboard),
  ClaimAnalytics: part(() => import('./ClaimAnalytics'), (m) => m.ClaimAnalytics),
  DishesManager: part(() => import('./DishesManager'), (m) => m.DishesManager),
  DishScreeningManager: part(() => import('./DishScreeningManager'), (m) => m.DishScreeningManager),
  DishApprovalManager: part(() => import('./DishApprovalManager'), (m) => m.DishApprovalManager),
  RestaurantDishesManager: part(() => import('./RestaurantDishesManager'), (m) => m.RestaurantDishesManager),
  CitiesManager: part(() => import('./CitiesManager'), (m) => m.CitiesManager),
  CollectionsManager: part(() => import('./CollectionsManager'), (m) => m.CollectionsManager),
  ChainsManager: part(() => import('./ChainsManager'), (m) => m.ChainsManager),
  ClaimReviewQueue: part(() => import('./ClaimReviewQueue'), (m) => m.ClaimReviewQueue),
  ClaimRequestsQueue: part(() => import('./ClaimRequestsQueue'), (m) => m.ClaimRequestsQueue),
  ClaimsVerificationManager: part(() => import('./ClaimsVerificationManager'), (m) => m.ClaimsVerificationManager),
  ReviewModerationManager: part(() => import('./ReviewModerationManager'), (m) => m.ReviewModerationManager),
  ReservationLinkDetector: part(() => import('./ReservationLinkDetector'), (m) => m.ReservationLinkDetector),
  RateLimitMonitor: part(() => import('./RateLimitMonitor'), (m) => m.RateLimitMonitor),
  UserRolesManager: part(() => import('./UserRolesManager'), (m) => m.UserRolesManager),
  SettingsManager: part(() => import('./SettingsManager'), (m) => m.SettingsManager),
  NotificationManager: part(() => import('./NotificationManager'), (m) => m.NotificationManager),
  UitgelichtDishesManager: part(() => import('./UitgelichtDishesManager'), (m) => m.UitgelichtDishesManager),
  SeoLandingPagesManager: part(() => import('./SeoLandingPagesManager'), (m) => m.SeoLandingPagesManager),
  NewsletterManager: part(() => import('./NewsletterManager'), (m) => m.NewsletterManager),
  RestaurantBulkMailer: part(() => import('./RestaurantBulkMailer'), (m) => m.RestaurantBulkMailer),
  UpgradeReviewRequests: part(() => import('./UpgradeReviewRequests'), (m) => m.UpgradeReviewRequests),
  MissingReservationOutreach: part(() => import('./MissingReservationOutreach'), (m) => m.MissingReservationOutreach),
  MenuScraper: part(() => import('./MenuScraper'), (m) => m.MenuScraper),
  ManualMenuUpload: part(() => import('./ManualMenuUpload'), (m) => m.ManualMenuUpload),
  EmptyDishesManager: part(() => import('./EmptyDishesManager'), (m) => m.EmptyDishesManager),
  DataExportManager: part(() => import('./DataExportManager'), (m) => m.DataExportManager),
  RestaurantAudit: part(() => import('./RestaurantAudit'), (m) => m.RestaurantAudit),
  RestaurantDiscovery: part(() => import('./RestaurantDiscovery'), (m) => m.RestaurantDiscovery),
  BrokenImageChecker: part(() => import('./BrokenImageChecker'), (m) => m.BrokenImageChecker),
  DuplicateMerger: part(() => import('./DuplicateMerger'), (m) => m.DuplicateMerger),
  CompletenessScore: part(() => import('./CompletenessScore'), (m) => m.CompletenessScore),
  GeocodeManager: part(() => import('./GeocodeManager'), (m) => m.GeocodeManager),
  AIMetadataEnrichment: part(() => import('./AIMetadataEnrichment'), (m) => m.AIMetadataEnrichment),
  PhotosManager: part(() => import('./PhotosManager'), (m) => m.PhotosManager),
  SeoHealthMonitor: part(() => import('./SeoHealthMonitor'), (m) => m.SeoHealthMonitor),
  BulkActionsManager: part(() => import('./BulkActionsManager'), (m) => m.BulkActionsManager),
  AuditTrail: part(() => import('./AuditTrail'), (m) => m.AuditTrail),
  ErrorLogsViewer: part(() => import('./ErrorLogsViewer'), (m) => m.ErrorLogsViewer),
  LinkHealthChecker: part(() => import('./LinkHealthChecker'), (m) => m.LinkHealthChecker),
  MissingWebsiteUrls: part(() => import('./MissingWebsiteUrls'), (m) => m.MissingWebsiteUrls),
  TestVisitsManager: part(() => import('./TestVisitsManager'), (m) => m.TestVisitsManager),
  SpotlightBookingsManager: part(() => import('./SpotlightBookingsManager'), (m) => m.SpotlightBookingsManager),
  CuisineDishesManager: part(() => import('./CuisineDishesManager'), (m) => m.CuisineDishesManager),
  ManualReviewQueue: part(() => import('./ManualReviewQueue'), (m) => m.ManualReviewQueue),
};

interface Section { parts: Lazy[]; render: (ctx: SectionContext) => ReactNode }

const one = (C: Lazy, props?: (ctx: SectionContext) => Record<string, unknown>): Section => ({
  parts: [C], render: (ctx) => <C {...(props ? props(ctx) : {})} />,
});
const stack = (...cs: Lazy[]): Section => ({
  parts: cs, render: () => <div className="space-y-6">{cs.map((C, i) => <C key={i} />)}</div>,
});
const card = (C: Lazy): Section => ({
  parts: [C], render: () => <Card><CardContent className="pt-6"><C /></CardContent></Card>,
});

export const hasSection = (id: string) => id in SECTIONS;

/** Every admin section by its `?section=` id. Each loads its own code only when opened. */
const SECTIONS: Record<string, Section> = {
  users: one(P.UsersList, (c) => ({ onOpenUser: c.onOpenUser })),
  support: one(P.SupportConversationsManager),
  'tag-requests': one(P.TagRequestsQueue),
  'event-releases': one(P.EventReleaseQueue),
  suggestions: one(P.RestaurantSuggestionsQueue),
  optouts: one(P.OptoutRequestsManager, (c) => ({ onOpenRestaurant: c.onOpenRestaurant })),
  contact: one(P.ContactMessagesManager),
  edits: one(P.PendingEditsQueue),
  presale: one(P.PresaleManager),
  outreach: one(P.OutreachManager, (ctx) => ({ onOpenRestaurant: ctx.onOpenRestaurant })),
  kpi: one(P.KpiDashboard),
  revenue: one(P.RevenueDashboard),
  'package-orders': one(P.PackageOrdersManager),
  'user-insights': one(P.UserInsights),
  'search-analytics': stack(P.SearchAnalytics, P.SearchLogReport),
  geographic: one(P.GeographicCoverage),
  churn: one(P.ChurnRiskDashboard),
  'claim-analytics': one(P.ClaimAnalytics),
  dishes: one(P.DishesManager, (c) => ({ onUpdate: c.onChanged })),
  'dish-approval': stack(P.DishScreeningManager, P.DishApprovalManager),
  'restaurant-dishes': one(P.RestaurantDishesManager),
  cities: one(P.CitiesManager, (c) => ({ onUpdate: c.onChanged })),
  collections: one(P.CollectionsManager),
  chains: one(P.ChainsManager),
  claims: {
    parts: [P.ClaimReviewQueue, P.ClaimRequestsQueue, P.ClaimsVerificationManager],
    render: (c) => (
      <Tabs defaultValue="review" className="space-y-4">
        <TabsList>
          <TabsTrigger value="review">Te beoordelen</TabsTrigger>
          <TabsTrigger value="requests">Claimverzoeken</TabsTrigger>
          <TabsTrigger value="verification">Verificatie</TabsTrigger>
        </TabsList>
        <TabsContent value="review"><P.ClaimReviewQueue onUpdate={c.onChanged} /></TabsContent>
        <TabsContent value="requests"><P.ClaimRequestsQueue onUpdate={c.onChanged} /></TabsContent>
        <TabsContent value="verification"><P.ClaimsVerificationManager /></TabsContent>
      </Tabs>
    ),
  },
  reviews: one(P.ReviewModerationManager),
  'reservation-detect': one(P.ReservationLinkDetector),
  'rate-limits': one(P.RateLimitMonitor),
  roles: one(P.UserRolesManager, (c) => ({ onUpdate: c.onChanged })),
  settings: card(P.SettingsManager),
  notifications: one(P.NotificationManager),
  seo: {
    parts: [P.UitgelichtDishesManager, P.SeoLandingPagesManager],
    render: () => (
      <div className="space-y-6">
        <P.UitgelichtDishesManager />
        <Card><CardContent className="pt-6"><P.SeoLandingPagesManager /></CardContent></Card>
      </div>
    ),
  },
  newsletter: card(P.NewsletterManager),
  'restaurant-mail': one(P.RestaurantBulkMailer),
  'upgrade-reviews': one(P.UpgradeReviewRequests),
  'reservation-outreach': one(P.MissingReservationOutreach),
  'menu-scraper': one(P.MenuScraper),
  'manual-menu': one(P.ManualMenuUpload),
  'empty-dishes': one(P.EmptyDishesManager, (c) => ({ onNavigateToTab: c.onNavigate })),
  'data-export': one(P.DataExportManager),
  audit: one(P.RestaurantAudit),
  discovery: one(P.RestaurantDiscovery),
  'broken-images': one(P.BrokenImageChecker),
  duplicates: one(P.DuplicateMerger),
  completeness: one(P.CompletenessScore),
  geocode: one(P.GeocodeManager),
  'ai-classify': one(P.AIMetadataEnrichment),
  photos: one(P.PhotosManager),
  'seo-health': one(P.SeoHealthMonitor),
  'bulk-actions': one(P.BulkActionsManager),
  'audit-trail': one(P.AuditTrail),
  'error-logs': one(P.ErrorLogsViewer),
  'link-health': one(P.LinkHealthChecker),
  'missing-website': one(P.MissingWebsiteUrls),
  'manual-review': one(P.ManualReviewQueue),
  'test-visits': one(P.TestVisitsManager),
  spotlight: one(P.SpotlightBookingsManager),
  cuisines: one(P.CuisineDishesManager),
};

/** The existing screen of a destination, wired to the admin shell. */
export function renderSection(id: string, api: { go: (id: string) => void; openRestaurant: (id: string) => void; openUser: (u: unknown) => void; changed: () => void }): ReactNode {
  const ctx: SectionContext = {
    onNavigate: (to) => api.go(to),
    onOpenRestaurant: (r) => api.openRestaurant(typeof r === 'string' ? r : (r as { id: string }).id),
    onOpenUser: api.openUser,
    onChanged: api.changed,
  };
  const s = SECTIONS[id];
  return s ? s.render(ctx) : null;
}

/** Fetch a section's code before it is opened (on hover or focus), so the click shows it at once. */
export function preloadSection(id: string) {
  SECTIONS[id]?.parts.forEach((p) => { p.preload().catch(() => undefined); });
}
