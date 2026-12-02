import { Inbox, Store, Mail, Crown, Settings, type LucideIcon } from 'lucide-react';

/** Open counts shown as badges; each key is filled by AdminPanel's stats query. */
export type AdminBadgeKey =
  | 'claims' | 'dishes' | 'reviews' | 'support' | 'contact' | 'edits' | 'tagRequests'
  | 'eventReleases' | 'optouts' | 'suggestions' | 'discovery' | 'manualReview'
  | 'outreachReplies' | 'menuService';

export type AdminBadges = Record<AdminBadgeKey, number>;

export const EMPTY_BADGES: AdminBadges = {
  claims: 0, dishes: 0, reviews: 0, support: 0, contact: 0, edits: 0, tagRequests: 0,
  eventReleases: 0, optouts: 0, suggestions: 0, discovery: 0, manualReview: 0,
  outreachReplies: 0, menuService: 0,
};

export interface AdminTab {
  /** Section id, also the `?section=` value in the URL. */
  id: string;
  label: string;
  description: string;
  badge?: AdminBadgeKey;
  /** A large standing backlog: shown on its tab in grey, left out of the red sidebar total. */
  backlog?: boolean;
  /** Sub-heading the tab is listed under in the group's tab bar. */
  sub?: string;
  /** Not in the tab bar: reached from the Vandaag work list, search or a link. */
  hidden?: boolean;
}

export interface AdminGroup {
  id: string;
  label: string;
  icon: LucideIcon;
  tabs: AdminTab[];
}

export const ADMIN_GROUPS: AdminGroup[] = [
  {
    id: 'today', label: 'Vandaag', icon: Inbox,
    tabs: [
      { id: 'today', label: 'Vandaag', description: 'Alles wat op je wacht, op volgorde van deadline' },
      { id: 'claims', label: 'Claims', description: 'Restaurant claims verwerken', badge: 'claims', hidden: true },
      { id: 'dish-approval', label: 'Gerecht-suggesties', description: 'Voorgestelde gerechten screenen en goedkeuren', badge: 'dishes', backlog: true, hidden: true },
      { id: 'reviews', label: 'Reviews', description: 'Reviews modereren', badge: 'reviews', hidden: true },
      { id: 'support', label: 'Support', description: 'Escalaties van de AI-klantenservice', badge: 'support', hidden: true },
      { id: 'contact', label: 'Contact', description: 'Vragen, meldingen en klachten van eigenaren en bezoekers', badge: 'contact', hidden: true },
      { id: 'edits', label: 'Wijzigingen', description: 'Naam- en beschrijvingswijzigingen die de automatische controle niet goedkeurde', badge: 'edits', hidden: true },
      { id: 'tag-requests', label: 'Tag-aanvragen', description: 'Door eigenaren aangevraagde keuken-, sfeer- of conceptlabels', badge: 'tagRequests', hidden: true },
      { id: 'event-releases', label: 'Evenementen', description: 'Specials en evenementen van eigenaren vrijgeven', badge: 'eventReleases', hidden: true },
      { id: 'optouts', label: 'Afmeldingen', description: 'Opt-out- en aanpasverzoeken van restaurants', badge: 'optouts', hidden: true },
      { id: 'suggestions', label: 'Restaurant-suggesties', description: 'Door bezoekers ingediende restaurants', badge: 'suggestions', hidden: true },
      { id: 'discovery', label: 'Discovery', description: 'Nieuwe restaurants uit de Google Places scan beoordelen', badge: 'discovery', backlog: true, hidden: true },
      { id: 'manual-review', label: 'Handmatig nakijken', description: 'Restaurants gemarkeerd om handmatig te controleren', badge: 'manualReview', backlog: true, hidden: true },
    ],
  },
  {
    id: 'restaurants', label: 'Restaurants', icon: Store,
    tabs: [
      { id: 'restaurants', label: 'Alle restaurants', description: 'Zoeken, filteren, bulk-acties en openen' },
      { id: 'chains', label: 'Ketens', description: 'Restaurant ketens beheren' },
      { id: 'bulk-import', label: 'Import', description: 'Restaurants importeren uit CSV' },
      { id: 'bulk-actions', label: 'Bulk per stad', description: 'Massale status-updates per stad of selectie' },
      { id: 'completeness', label: 'Volledigheid', description: 'Datakwaliteit per restaurant', sub: 'Gereedschap' },
      { id: 'audit', label: 'Audit', description: 'Restaurantgegevens controleren', sub: 'Gereedschap' },
      { id: 'duplicates', label: 'Duplicaten', description: 'Dubbele restaurants samenvoegen', sub: 'Gereedschap' },
      { id: 'empty-dishes', label: 'Zonder gerechten', description: 'Restaurants zonder gerechten', sub: 'Menu' },
      { id: 'menu-scraper', label: 'Menu scraper', description: 'Gerechten van websites scrapen', sub: 'Menu' },
      { id: 'manual-menu', label: 'Handmatig menu', description: 'Foto of PDF uploaden waar scrapen niet werkt', sub: 'Menu' },
      { id: 'missing-website', label: 'Website aanvullen', description: 'Website-URL aanvullen via Google Places', sub: 'Aanvullen' },
      { id: 'google-enrich', label: 'Google verrijking', description: 'Ratings en openingstijden importeren', sub: 'Aanvullen' },
      { id: 'photos', label: 'Foto’s ophalen', description: 'Google-foto’s ophalen', sub: 'Aanvullen' },
      { id: 'geocode', label: 'Coördinaten', description: 'Coördinaten toekennen', sub: 'Aanvullen' },
      { id: 'reservation-detect', label: 'Reserveringslinks', description: 'TheFork, Zenchef en OpenTable links vinden op websites', sub: 'Aanvullen' },
      { id: 'ai-classify', label: 'AI-classificatie', description: 'Keuken, sfeer en concept via AI', sub: 'Aanvullen' },
      { id: 'link-health', label: 'Dode links', description: 'Controleer of restaurant-websites nog werken', sub: 'Controleren' },
      { id: 'broken-images', label: 'Kapotte foto’s', description: 'Kapotte afbeeldingen opsporen', sub: 'Controleren' },
      { id: 'seo-health', label: 'SEO-problemen', description: 'SEO-problemen monitoren', sub: 'Controleren' },
    ],
  },
  {
    id: 'growth', label: 'Groei', icon: Mail,
    tabs: [
      { id: 'outreach', label: 'Outreach', description: 'Mailgolf naar eigenaren, antwoorden en claim-opvolging', badge: 'outreachReplies' },
      { id: 'restaurant-mail', label: 'Mail restaurants', description: 'Vrije mail aan een selectie restaurants' },
      { id: 'newsletter', label: 'Nieuwsbrief', description: 'Edities en plaatsingen' },
      { id: 'upgrade-reviews', label: 'Review-verzoeken', description: 'Eigenaren vragen om reviews te verzamelen' },
      { id: 'reservation-outreach', label: 'Reserveringslink-mail', description: 'Mail eigenaren zonder reserveringslink' },
      { id: 'notifications', label: 'Notificaties', description: 'E-mail notificatie wachtrij' },
      { id: 'presale', label: 'Presale', description: 'Presale-doelgroep van voor de launch' },
      { id: 'seo', label: 'SEO-pagina’s', description: 'Gerecht × stad landingspagina’s en uitgelichte gerechten', sub: 'Content' },
      { id: 'collections', label: 'Collecties', description: 'Samengestelde restaurantcollecties', sub: 'Content' },
    ],
  },
  {
    id: 'revenue', label: 'Omzet', icon: Crown,
    tabs: [
      { id: 'package-orders', label: 'Overzicht', description: 'Uitgelicht, Owner Pro, Menuservice en evenementen', badge: 'menuService' },
      { id: 'featured-slots', label: 'Uitgelicht-plekken', description: 'Plekken per pagina en sfeer-pricing' },
      { id: 'sponsored', label: 'Sponsored', description: 'Gesponsorde producten beheren' },
      { id: 'revenue', label: 'Oude producten', description: 'Featured spots, gesponsorde gerechten en nieuwsbrief' },
    ],
  },
  {
    id: 'more', label: 'Meer', icon: Settings,
    tabs: [
      { id: 'kpi', label: 'KPI’s', description: 'Platformgroei en kerncijfers', sub: 'Inzichten' },
      { id: 'search-analytics', label: 'Zoeken', description: 'Populaire zoekopdrachten, zonder resultaat en klikken', sub: 'Inzichten' },
      { id: 'claim-analytics', label: 'Claim-funnel', description: 'Claim funnel en conversie', sub: 'Inzichten' },
      { id: 'geographic', label: 'Dekking', description: 'Restaurantdichtheid per stad', sub: 'Inzichten' },
      { id: 'users', label: 'Gebruikers', description: 'Geregistreerde gebruikers', sub: 'Inzichten' },
      { id: 'user-insights', label: 'Gebruikersgedrag', description: 'Gebruikersactiviteit en retentie', sub: 'Inzichten' },
      { id: 'churn', label: 'Verlooprisico', description: 'Inactieve eigenaren en retentie', sub: 'Inzichten' },
      { id: 'dishes', label: 'Gerechten', description: 'Gerecht-taxonomie beheren', sub: 'Catalogus' },
      { id: 'restaurant-dishes', label: 'Bekend om', description: 'Restaurant-gerecht koppelingen', sub: 'Catalogus' },
      { id: 'cities', label: 'Steden', description: 'Steden en regio’s beheren', sub: 'Catalogus' },
      { id: 'settings', label: 'Instellingen', description: 'Platformconfiguratie, waaronder de launchdatum', sub: 'Systeem' },
      { id: 'roles', label: 'Rollen', description: 'Gebruikersrollen toewijzen', sub: 'Systeem' },
      { id: 'audit-trail', label: 'Logboek', description: 'Alle admin-acties', sub: 'Systeem' },
      { id: 'error-logs', label: 'Fouten', description: 'Frontend crashes en errors van gebruikers', sub: 'Systeem' },
      { id: 'rate-limits', label: 'API-bescherming', description: 'Rate limits, kill-switch en AI/API-gebruik', sub: 'Systeem' },
      { id: 'data-export', label: 'Export', description: 'Data exporteren als CSV', sub: 'Systeem' },
    ],
  },
];

/** Old section ids that were merged into another tab; old links keep working. */
const SECTION_ALIASES: Record<string, string> = {
  'dish-screening': 'dish-approval',
  'search-log': 'search-analytics',
  activity: 'audit-trail',
  // Groups merged in the five-place navigation (December 2026).
  queues: 'today',
  quality: 'completeness',
  content: 'dishes',
  insights: 'kpi',
  system: 'settings',
};

const TAB_INDEX = new Map<string, { group: AdminGroup; tab: AdminTab }>();
for (const group of ADMIN_GROUPS) for (const tab of group.tabs) TAB_INDEX.set(tab.id, { group, tab });

/**
 * Resolve a section id, an old alias or a group id (its first tab) to its group
 * and tab; unknown ids fall back to Vandaag.
 */
export function resolveSection(section: string | null | undefined) {
  const id = section ? SECTION_ALIASES[section] ?? section : 'today';
  const hit = TAB_INDEX.get(id);
  if (hit) return hit;
  const group = ADMIN_GROUPS.find((g) => g.id === id);
  if (group) return { group, tab: group.tabs[0] };
  return TAB_INDEX.get('today')!;
}

/** Red sidebar count: items people are waiting on, without standing backlogs. */
export function groupBadgeTotal(group: AdminGroup, badges: AdminBadges) {
  return group.tabs.reduce((sum, t) => sum + (t.badge && !t.backlog ? badges[t.badge] : 0), 0);
}
