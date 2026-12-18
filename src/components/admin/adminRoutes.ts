import type { FunctionEntry } from './functionSearch';
import type { AdminBadgeKey } from './adminNav';

/**
 * Every admin destination, in one list. The sidebar, "Alle functies", Cmd+K and the router all read
 * this list, so a page exists in exactly one place. `route` is the path below /admin.
 */
export interface AdminDest extends FunctionEntry { route: string }

export const ADMIN_GROUPS = ['Vandaag', 'Restaurants', 'Datakwaliteit', 'Berichten', 'Catalogus', 'Omzet', 'Inzichten'] as const;
export const MENU_LEVELS = [...ADMIN_GROUPS, 'Systeem'];

export const ADMIN_DESTS: AdminDest[] = [
  {"id": "today", "g": "Vandaag", "name": "Werklijst", "route": "vandaag", "from": "Vandaag › Vandaag", "note": "Werklijst, dagoverzicht, testmails en systeemstatus."},
  {"id": "claims", "g": "Vandaag", "name": "Claims", "route": "vandaag/claims", "from": "Vandaag › Claims", "note": "Te beoordelen, Claimverzoeken en Verificatie in één rij per aanvraag. Alleen oude verzoeken in groepsacties."},
  {"id": "dish-approval", "g": "Vandaag", "name": "Gerechtsuggesties", "route": "vandaag/gerechtsuggesties", "from": "Vandaag › Gerecht-suggesties", "note": "Automatische controle, daarna handmatig of samen goedkeuren."},
  {"id": "reviews", "g": "Vandaag", "name": "Reviews", "route": "vandaag/reviews", "from": "Vandaag › Reviews", "note": "Moderatie en groepsacties."},
  {"id": "support", "g": "Vandaag", "name": "Klantenservice", "route": "vandaag/klantenservice", "from": "Vandaag › Support", "note": "Gesprekken die de digitale assistent heeft overgedragen."},
  {"id": "contact", "g": "Vandaag", "name": "Contactberichten", "route": "vandaag/contactberichten", "from": "Vandaag › Contact", "note": "Formulier, antwoord per e-mail, status en interne notitie."},
  {"id": "edits", "g": "Vandaag", "name": "Wijzigingen", "route": "vandaag/wijzigingen", "from": "Vandaag › Wijzigingen", "note": "Naam en beschrijving die de automatische controle niet doorstaan."},
  {"id": "tag-requests", "g": "Vandaag", "name": "Labelaanvragen", "route": "vandaag/labelaanvragen", "from": "Vandaag › Tag-aanvragen", "note": "Keuken, sfeer en concept."},
  {"id": "event-releases", "g": "Vandaag", "name": "Evenementen", "route": "vandaag/evenementen", "from": "Vandaag › Evenementen", "note": "Evenementen en aanbiedingen van eigenaren vrijgeven."},
  {"id": "optouts", "g": "Vandaag", "name": "Afmeldingen", "route": "vandaag/afmeldingen", "from": "Vandaag › Afmeldingen", "note": "Afmelden en aanpasverzoeken behandelen."},
  {"id": "suggestions", "g": "Vandaag", "name": "Restaurantsuggesties", "route": "vandaag/restaurantsuggesties", "from": "Vandaag › Restaurant-suggesties", "note": "Inzendingen van bezoekers controleren."},
  {"id": "discovery", "g": "Vandaag", "name": "Gevonden restaurants", "route": "vandaag/gevonden-restaurants", "from": "Vandaag › Discovery", "note": "Nieuwe restaurants uit Overture Maps importeren en beoordelen."},
  {"id": "manual-review", "g": "Vandaag", "name": "Handmatig nakijken", "route": "vandaag/handmatig-nakijken", "from": "Vandaag › Handmatig nakijken", "note": "Gemarkeerde restaurants uit de lijst."},
  {"id": "restaurants", "g": "Restaurants", "name": "Alle restaurants", "route": "restaurants", "from": "Restaurants › Alle restaurants", "note": "Tien filters, gerichte oplossingen, groepsacties en een eigen pagina per restaurant."},
  {"id": "chains", "g": "Catalogus", "name": "Ketens", "route": "catalogus/ketens", "from": "Restaurants › Ketens", "note": "Vestigingen aan een keten koppelen."},
  {"id": "bulk-actions", "g": "Restaurants", "name": "Acties per stad", "route": "restaurants/acties-per-stad", "from": "Restaurants › Bulk per stad", "note": "Status voor een stad of selectie aanpassen."},
  {"id": "completeness", "g": "Datakwaliteit", "name": "Volledigheid", "route": "datakwaliteit/volledigheid", "from": "Restaurants › Gereedschap › Volledigheid", "note": "Score per restaurant en doorklik naar ontbrekende velden."},
  {"id": "audit", "g": "Datakwaliteit", "name": "Gegevenscontrole", "route": "datakwaliteit/gegevenscontrole", "from": "Restaurants › Gereedschap › Audit", "note": "Afwijkende gegevens per restaurant controleren."},
  {"id": "duplicates", "g": "Datakwaliteit", "name": "Dubbele restaurants", "route": "datakwaliteit/dubbele-restaurants", "from": "Restaurants › Gereedschap › Duplicaten", "note": "Twee vermeldingen vergelijken en samenvoegen."},
  {"id": "empty-dishes", "g": "Datakwaliteit", "name": "Zonder gerechten", "route": "datakwaliteit/zonder-gerechten", "from": "Restaurants › Menu › Zonder gerechten", "note": "Ook bereikbaar via Vandaag › Menu ontbreekt. Naar ophalen of uploaden."},
  {"id": "menu-scraper", "g": "Datakwaliteit", "name": "Menu ophalen", "route": "datakwaliteit/menu-ophalen", "from": "Restaurants › Menu › Menu scraper", "note": "Gerechten van websites inlezen en mislukte pogingen controleren."},
  {"id": "manual-menu", "g": "Datakwaliteit", "name": "Menu uploaden", "route": "datakwaliteit/menu-uploaden", "from": "Restaurants › Menu › Handmatig menu", "note": "Foto of pdf toevoegen als ophalen niet lukt."},
  {"id": "missing-website", "g": "Datakwaliteit", "name": "Website aanvullen", "route": "datakwaliteit/website-aanvullen", "from": "Restaurants › Aanvullen › Website aanvullen", "note": "Website handmatig invullen na controle van naam en adres. Ook rechtstreeks op Vandaag."},
  {"id": "photos", "g": "Datakwaliteit", "name": "Foto’s ophalen", "route": "datakwaliteit/fotos-ophalen", "from": "Restaurants › Aanvullen › Foto’s ophalen", "note": "Restaurantfoto’s beheren en aanvullen."},
  {"id": "geocode", "g": "Datakwaliteit", "name": "Coördinaten", "route": "datakwaliteit/coordinaten", "from": "Restaurants › Aanvullen › Coördinaten", "note": "Positie bepalen op basis van adres."},
  {"id": "reservation-detect", "g": "Datakwaliteit", "name": "Reserveringslinks", "route": "datakwaliteit/reserveringslinks", "from": "Restaurants › Aanvullen › Reserveringslinks", "note": "TheFork, Zenchef en OpenTable herkennen op websites."},
  {"id": "ai-classify", "g": "Datakwaliteit", "name": "AI-classificatie", "route": "datakwaliteit/ai-classificatie", "from": "Restaurants › Aanvullen › AI-classificatie", "note": "Keuken, sfeer en concept bepalen."},
  {"id": "link-health", "g": "Datakwaliteit", "name": "Dode links", "route": "datakwaliteit/dode-links", "from": "Restaurants › Controleren › Dode links", "note": "Websites controleren die niet reageren."},
  {"id": "broken-images", "g": "Datakwaliteit", "name": "Kapotte foto’s", "route": "datakwaliteit/kapotte-fotos", "from": "Restaurants › Controleren › Kapotte foto’s", "note": "Foto’s die niet laden opsporen."},
  {"id": "seo-health", "g": "Datakwaliteit", "name": "SEO-problemen", "route": "datakwaliteit/seo-problemen", "from": "Restaurants › Controleren › SEO-problemen", "note": "Vindbaarheid van restaurantpagina’s controleren."},
  {"id": "outreach", "g": "Berichten", "name": "Eigenaren benaderen", "route": "berichten/eigenaren-benaderen", "from": "Groei › Outreach", "note": "Campagnes, Postvak, opvolging van claims, doelgroepen, mail en instellingen. Antwoorden ook via Vandaag."},
  {"id": "restaurant-mail", "g": "Berichten", "name": "Vrije mail", "route": "berichten/vrije-mail", "from": "Groei › Mail restaurants", "note": "Een eigen bericht naar geselecteerde restaurants."},
  {"id": "newsletter", "g": "Berichten", "name": "Nieuwsbrief", "route": "berichten/nieuwsbrief", "from": "Groei › Nieuwsbrief", "note": "Edities en plaatsingen. Oude verkopen blijven onder Omzet."},
  {"id": "upgrade-reviews", "g": "Berichten", "name": "Reviewverzoeken", "route": "berichten/reviewverzoeken", "from": "Groei › Review-verzoeken", "note": "Eigenaren vragen om reviews te verzamelen."},
  {"id": "reservation-outreach", "g": "Berichten", "name": "Reserveringsmail", "route": "berichten/reserveringsmail", "from": "Groei › Reserveringslink-mail", "note": "Restaurants om een ontbrekende reserveringslink vragen."},
  {"id": "notifications", "g": "Berichten", "name": "Verzendwachtrij", "route": "berichten/verzendwachtrij", "from": "Groei › Notificaties", "note": "Automatische meldingen en verzendstatus."},
  {"id": "presale", "g": "Berichten", "name": "Voorverkoop", "route": "berichten/voorverkoop", "from": "Groei › Presale", "note": "Doelgroep van voor de lancering."},
  {"id": "seo", "g": "Catalogus", "name": "SEO-pagina’s", "route": "catalogus/seo-paginas", "from": "Groei › Content › SEO-pagina’s", "note": "Gerecht per stad, snelle invoer en Uitgelichte gerechten als redactionele keuze. Betaalde plekken staan onder Omzet."},
  {"id": "collections", "g": "Catalogus", "name": "Collecties", "route": "catalogus/collecties", "from": "Groei › Content › Collecties", "note": "Samengestelde restaurantlijsten beheren."},
  {"id": "package-orders", "g": "Omzet", "name": "Bestellingen", "route": "omzet/bestellingen", "from": "Omzet › Overzicht", "note": "Topplek, Uitgelicht, bundels, Owner Pro, Menuservice en evenementen. Menuservice ook via Vandaag."},
  {"id": "revenue", "g": "Omzet", "name": "Archief › Oude producten", "route": "omzet/archief-oude-producten", "from": "Omzet › Oude producten", "note": "Oude plekken, gesponsorde gerechten en nieuwsbriefplaatsingen blijven raadpleegbaar en beheerbaar."},
  {"id": "kpi", "g": "Inzichten", "name": "Kerncijfers", "route": "inzichten/kerncijfers", "from": "Meer › Inzichten › KPI’s", "note": "Platformgroei en het centrale overzicht met zeven ingangen."},
  {"id": "search-analytics", "g": "Inzichten", "name": "Zoekopdrachten", "route": "inzichten/zoekopdrachten", "from": "Meer › Inzichten › Zoeken", "note": "Populair, zonder resultaat, klikken en zoeklogboek."},
  {"id": "claim-analytics", "g": "Inzichten", "name": "Claimverloop", "route": "inzichten/claimverloop", "from": "Meer › Inzichten › Claim-funnel", "note": "Van aanvraag tot goedkeuring, inclusief conversie."},
  {"id": "geographic", "g": "Inzichten", "name": "Dekking per stad", "route": "inzichten/dekking-per-stad", "from": "Meer › Inzichten › Dekking", "note": "Restaurantdichtheid per stad."},
  {"id": "users", "g": "Inzichten", "name": "Gebruikers", "route": "inzichten/gebruikers", "from": "Meer › Inzichten › Gebruikers", "note": "Gebruikerslijst met profielvenster. Ook via zoeken."},
  {"id": "user-insights", "g": "Inzichten", "name": "Gebruikersgedrag", "route": "inzichten/gebruikersgedrag", "from": "Meer › Inzichten › Gebruikersgedrag", "note": "Activiteit en terugkeer."},
  {"id": "churn", "g": "Inzichten", "name": "Verlooprisico", "route": "inzichten/verlooprisico", "from": "Meer › Inzichten › Verlooprisico", "note": "Inactieve eigenaren en behoud."},
  {"id": "dishes", "g": "Catalogus", "name": "Gerechten", "route": "catalogus/gerechten", "from": "Meer › Catalogus › Gerechten", "note": "Gerechtgroepen en indeling."},
  {"id": "restaurant-dishes", "g": "Catalogus", "name": "Bekend om", "route": "catalogus/bekend-om", "from": "Meer › Catalogus › Bekend om", "note": "Kenmerkende gerechten per restaurant."},
  {"id": "cities", "g": "Catalogus", "name": "Steden", "route": "catalogus/steden", "from": "Meer › Catalogus › Steden", "note": "Steden en regio’s beheren."},
  {"id": "settings", "g": "Systeem", "name": "Instellingen", "route": "systeem/instellingen", "from": "Meer › Systeem › Instellingen", "note": "Platforminstellingen en startdatum."},
  {"id": "roles", "g": "Systeem", "name": "Rollen", "route": "systeem/rollen", "from": "Meer › Systeem › Rollen", "note": "Rollen toewijzen."},
  {"id": "audit-trail", "g": "Systeem", "name": "Logboek", "route": "systeem/logboek", "from": "Meer › Systeem › Logboek", "note": "Alle beheeracties. Vanuit een restaurant gefilterd op dat restaurant."},
  {"id": "error-logs", "g": "Systeem", "name": "Fouten", "route": "systeem/fouten", "from": "Meer › Systeem › Fouten", "note": "Foutmeldingen van bezoekers en vastgelopen schermen."},
  {"id": "rate-limits", "g": "Systeem", "name": "API-bescherming", "route": "systeem/api-bescherming", "from": "Meer › Systeem › API-bescherming", "note": "Aanvraaglimieten, noodstop en AI- en API-gebruik."},
  {"id": "data-export", "g": "Systeem", "name": "CSV exporteren", "route": "systeem/csv-exporteren", "from": "Meer › Systeem › Export", "note": "Gegevens als CSV downloaden."},
  // Added after the 17 December function map; same style, reached through Alle functies and Cmd+K.
  { id: 'test-visits', g: 'Catalogus', name: 'Testbezoeken', route: 'catalogus/testbezoeken', from: 'Groei › Content › Testbezoeken', note: 'Aanvragen van eigenaren voor Getest door Dishloopr.' },
  { id: 'cuisines', g: 'Catalogus', name: 'Keukens', route: 'catalogus/keukens', from: 'Groei › Content › Keukens', note: 'Welke gerechten een keuken maken voor de keukenpagina’s.' },
  { id: 'spotlight', g: 'Omzet', name: 'Stadsspotlight', route: 'omzet/stadsspotlight', from: 'Omzet › Stadsspotlight', note: 'Boekingen per stad per week.' },
  // Overview pages of the new structure.
  { id: 'kwaliteit', g: 'Datakwaliteit', name: 'Problemen', route: 'datakwaliteit' },
  { id: 'campagnes', g: 'Berichten', name: 'Campagnes', route: 'berichten' },
  { id: 'post', g: 'Berichten', name: 'Postvak', route: 'berichten/postvak' },
  { id: 'historie', g: 'Berichten', name: 'Mailgeschiedenis', route: 'berichten/geschiedenis' },
  { id: 'catalogus', g: 'Catalogus', name: 'Catalogus', route: 'catalogus' },
  { id: 'archief', g: 'Omzet', name: 'Archief', route: 'omzet/archief' },
  { id: 'overzicht', g: 'Vandaag', name: 'Dagoverzicht', route: 'vandaag/overzicht' },
  { id: 'antwoord', g: 'Vandaag', name: 'Antwoorden', route: 'vandaag/antwoorden' },
  { id: 'service', g: 'Vandaag', name: 'Menuservice', route: 'vandaag/menuservice' },
  { id: 'ontbreekt', g: 'Vandaag', name: 'Menu ontbreekt', route: 'vandaag/menu-ontbreekt' },
];

/**
 * Old `?section=` values. Merged tabs, and the four tools that left the product: their link opens
 * the working successor (see docs/admin-bouw-2026-12-17.md).
 */
export const SECTION_ALIASES: Record<string, string> = {
  'dish-screening': 'dish-approval', 'search-log': 'search-analytics', activity: 'audit-trail',
  queues: 'today', quality: 'completeness', content: 'dishes', insights: 'kpi', system: 'settings',
  more: 'kpi', growth: 'outreach',
  // Removed 15 Nov 2026 (no Google Places content): import now runs through Overture in Gevonden restaurants.
  'bulk-import': 'discovery', 'google-enrich': 'kwaliteit',
  // Removed 19 Nov 2026 (paid visibility): places are sold per page by owners, orders land in Bestellingen.
  'featured-slots': 'package-orders', sponsored: 'revenue',
};

/** Old Vandaag `?open=` values: the screen a queue used to show, mapped to the queue that owns it now. */
const OPEN_ALIASES: Record<string, string> = {
  'package-orders': 'service', outreach: 'antwoord', 'empty-dishes': 'ontbreekt', overview: 'overzicht',
};

const BY_ID = new Map(ADMIN_DESTS.map((d) => [d.id, d]));
const BY_ROUTE = new Map(ADMIN_DESTS.map((d) => [d.route, d]));
export const dest = (id: string) => BY_ID.get(id);
export const pathFor = (id: string) => '/admin/' + (BY_ID.get(id)?.route ?? 'vandaag');

/** The destination for a path below /admin, a restaurant page, or nothing (unknown path). */
const GROUP_START: Record<string, string> = { omzet: 'package-orders', inzichten: 'kpi', systeem: 'settings' };

export function resolvePath(sub: string): { id: string; restaurant?: { id: string; tab: string } } | null {
  const clean = sub.replace(/^\/+|\/+$/g, '');
  if (!clean) return { id: 'today' };
  const hit = BY_ROUTE.get(clean);
  if (hit) return { id: hit.id };
  const m = clean.match(/^restaurants\/([^/]+)(?:\/([a-z]+))?$/i);
  if (m) return { id: 'restaurant', restaurant: { id: m[1], tab: m[2] || 'overzicht' } };
  // A bare group link (/admin/omzet) opens that group's start page.
  const group = GROUP_START[clean];
  return group ? { id: group } : null;
}

/** A legacy `/admin?section=..&open=..` link, as the new path (other params are kept by the caller). */
export function legacyTarget(section: string | null, open: string | null): string | null {
  if (!section) return null;
  if (section === 'today' && open) return OPEN_ALIASES[open] ?? (BY_ID.has(open) ? open : 'today');
  const id = SECTION_ALIASES[section] ?? section;
  if (BY_ID.has(id)) return id;
  return null;
}

/** Group of a destination; restaurant pages belong to Restaurants. */
export const groupOf = (id: string) => (id === 'restaurant' ? 'Restaurants' : BY_ID.get(id)?.g ?? 'Vandaag');

/** Vandaag queues in their fixed order, with promise in working days. Backlogs count grey. */
export const QUEUES: { id: string; badge: AdminBadgeKey | 'menuMissing'; sla?: number; back?: boolean }[] = [
  { id: 'claims', badge: 'claims', sla: 2 },
  { id: 'contact', badge: 'contact', sla: 1 },
  { id: 'service', badge: 'menuService', sla: 3 },
  { id: 'antwoord', badge: 'outreachReplies', sla: 1 },
  { id: 'support', badge: 'support', sla: 1 },
  { id: 'edits', badge: 'edits', sla: 2 },
  { id: 'tag-requests', badge: 'tagRequests', sla: 2 },
  { id: 'event-releases', badge: 'eventReleases', sla: 2 },
  { id: 'optouts', badge: 'optouts', sla: 2 },
  { id: 'reviews', badge: 'reviews' },
  { id: 'suggestions', badge: 'suggestions' },
  { id: 'dish-approval', badge: 'dishes', back: true },
  { id: 'discovery', badge: 'discovery', back: true },
  { id: 'manual-review', badge: 'manualReview', back: true },
  { id: 'ontbreekt', badge: 'menuMissing', back: true },
];
