// Navigation model of the owner dashboard (approved mockup, handover bron/app.jsx): five places,
// their sub tabs, every function with its own /eigenaar/<key> URL, and the old ids that still arrive
// from mails, Stripe returns and bookmarks (?tab=, ?section=).

export type Area = 'vandaag' | 'pagina' | 'gasten' | 'resultaat' | 'zichtbaarheid' | 'instellingen';

export const PAGES: [Area, string][] = [
  ['vandaag', 'Vandaag'],
  ['pagina', 'Mijn pagina'],
  ['gasten', 'Gasten'],
  ['resultaat', 'Resultaat'],
  ['zichtbaarheid', 'Zichtbaarheid'],
];

/** [key, title, description, pro] in the mockup's order; groups slice this list. */
export const CONTENT: [string, string, string, boolean?][] = [
  ['profiel', 'Contact en adres', 'Naam, beschrijving, adres, telefoon en website.'],
  ['tijden', 'Openingstijden', 'Pas je gewone tijden en uitzonderingen aan.'],
  ['fotos', 'Foto’s', 'Beheer de foto’s van je restaurant.'],
  ['sociaal', 'Sociale media', 'Koppel Instagram of TikTok aan je pagina.'],
  ['faciliteiten', 'Faciliteiten', 'Geef aan wat gasten bij jou vinden.'],
  ['parkeren', 'Parkeren', 'Vertel gasten waar ze kunnen parkeren.'],
  ['talen', 'Meertalig profiel', 'Beheer je profiel in vijf talen.', true],
  ['upload', 'Menu uploaden', 'Kies een menukaart als pdf.'],
  ['simulatie', 'Wat als?', 'Verken een aanpassing voordat je iets wijzigt.'],
  ['gerechten', 'Gerechten beheren', 'Beheer naam, prijs, categorie en dieetopties.'],
  ['analyse', 'Reviewanalyse', 'Bekijk wat gasten noemen in hun reviews.'],
  ['sjablonen', 'Antwoordsjablonen', 'Bewaar je eigen tekst voor een volgend antwoord.', true],
  ['prive', 'Privéfeedback', 'Reacties van je gasten via de QR-code.', true],
  ['reserveren', 'Reserveringen', 'Stel je link in en bekijk de klikken.'],
  ['zenchef', 'Zenchef', 'Beheer je bestaande koppeling.'],
  ['codes', 'Kortingscodes', 'Beheer je eigen acties.'],
  ['deals', 'Aanbiedingen', 'Beheer aanbiedingen voor terugkerende gasten.', true],
  ['stempelkaart', 'Stempelkaart', 'Houd je digitale stempelkaart bij.', true],
  ['samen', 'Samenwerkingen', 'Bekijk samenwerkingen met andere restaurants.', true],
  ['deel', 'Bericht maken', 'Maak een bericht voor sociale media.', true],
  ['account', 'Account', 'Beheer je profiel, wachtwoord en sessie.'],
  ['meldingen', 'Meldingen instellen', 'Kies welke rapporten je wilt ontvangen.'],
  ['team', 'Team', 'Bekijk leden en hun toegang tot deze vestiging.', true],
  ['facturen', 'Facturen', 'Bekijk de kosten per product.'],
  ['test', 'Getest door Dishloopr', 'Vraag een bezoek aan voor je restaurant.'],
  ['kalender', 'Evenementenkalender', 'Bekijk je evenementen en hun status.'],
  ['rapport', 'Rapport betaalde plekken', 'Vertoningen en klikken per betaalde plek.'],
  ['pro', 'Owner Pro', 'Inzichten, AI-antwoorden, extra gerechten en teambeheer.'],
  ['tag-aanvraag', 'Tag aanvragen', 'Stel een kenmerk voor dat nog ontbreekt.'],
  ['collecties', 'Mijn collecties', 'Bekijk de collecties waarin je staat.'],
];

/** Resultaat detail screens: [title, question]. All are Pro depth except the first. */
export const ANALYTICS: [string, string][] = [
  ['Bezoekers', 'Wie bekeek je pagina?'],
  ['Positie', 'Waar sta je in de resultaten?'],
  ['Van zoeken naar klikken', 'Van vertoning naar je pagina'],
  ['Zoektermen', 'Op welke woorden zoeken gasten?'],
  ['Positie door de tijd', 'Je plek per week'],
  ['Gemiste vraag', 'Waar zoeken gasten nog meer naar?'],
  ['Prijsvergelijking', 'Prijzen van vergelijkbare gerechten'],
  ['Afwijkingen', 'Wat viel op deze week?'],
  ['Weekadvies', 'Bevestig je voorgestelde gerecht.'],
  ['Kanalen', 'Via welke ingang kom je in beeld?'],
  ['Vergelijk periodes', 'Bekijk dezelfde cijfers per periode'],
  ['Beste moment om te plaatsen', 'Wanneer zijn gasten actief?'],
  ['Per gerecht', 'Welke gerechten vallen op?'],
  ['Je pagina verbeteren', 'Wat kun je nog aanvullen?'],
  ['Buurtanalyse', 'Wat is populair in jouw buurt?'],
  ['Vergelijk met anderen', 'Hoe zichtbaar zijn vergelijkbare restaurants?'],
  ['Verloren aan een ander', 'Waar klikken gasten verder?'],
  ['Piekuren', 'Op welke tijden wordt het meest gezocht?'],
  ['Rendement van promoties', 'Bekijk wat betaalde plekken opleveren.'],
];

export const SUBNAV: Record<'pagina' | 'gasten' | 'resultaat' | 'zichtbaarheid', [string, string][]> = {
  pagina: [['pagina', 'Menu'], ['gegevens', 'Profiel'], ['fotos', 'Foto’s']],
  gasten: [['gasten', 'Reviews'], ['prive', 'Feedback'], ['reserveren', 'Reserveren'], ['terug', 'Terugkeer']],
  resultaat: [['resultaat', 'Overzicht'], ['bezoekers', 'Bezoekers en gerechten'], ['markt', 'Markt']],
  zichtbaarheid: [['zichtbaarheid', 'Overzicht'], ['aanbod', 'Aanbod'], ['rapport', 'Rapport'], ['facturen', 'Facturen']],
};

export const OTHER: [string, string][] = [
  ['instellingen', 'Instellingen'],
  ['gegevens', 'Profiel'],
  ['terug', 'Gasten laten terugkomen'],
  ['bezoekers', 'Bezoekers en gerechten'],
  ['markt', 'Markt'],
  ['aanbod', 'Alle pakketten'],
  ['score', 'Paginascore'],
  ['export', 'Cijfers exporteren'],
];

const SIDE_SALES = ['test', 'kalender', 'rapport', 'pro', 'tag-aanvraag', 'collecties', 'facturen'];

/** Which of the five places (or Instellingen) a key belongs to, for the active nav item. */
export function areaOf(k: string): Area {
  if (PAGES.some(([a]) => a === k)) return k as Area;
  if (k === 'score') return 'vandaag';
  if (['gegevens', ...CONTENT.slice(0, 10).map(c => c[0])].includes(k)) return 'pagina';
  if (['terug', ...CONTENT.slice(10, 20).map(c => c[0])].includes(k)) return 'gasten';
  if (['bezoekers', 'export', 'markt'].includes(k) || k.startsWith('analyse-')) return 'resultaat';
  if (['aanbod', ...SIDE_SALES].includes(k)) return 'zichtbaarheid';
  return 'instellingen';
}

/** Keys the app stores do not allow selling (web-only purchases). */
export const needsWeb = (k: string) => ['aanbod', 'test', 'tag-aanvraag'].includes(k);

export const KNOWN = new Set<string>([
  ...PAGES.map(p => p[0]), ...CONTENT.map(c => c[0]), ...OTHER.map(o => o[0]),
  ...Object.values(SUBNAV).flat().map(s => s[0]), ...ANALYTICS.map((_, j) => 'analyse-' + j),
]);

export const titleOf = (k: string) =>
  PAGES.find(p => p[0] === k)?.[1] ||
  CONTENT.find(c => c[0] === k)?.[1] ||
  OTHER.find(o => o[0] === k)?.[1] ||
  (k.startsWith('analyse-') ? ANALYTICS[Number(k.slice(8))]?.[0] : undefined) ||
  'Je restaurant';

/** Old tab and section ids (mails, Stripe return URLs, bookmarks) mapped to their new place. */
const ALIASES: Record<string, string> = {
  overview: 'vandaag',
  profile: 'gegevens',
  content: 'gegevens',
  menu: 'pagina',
  reviews: 'gasten',
  reservations: 'reserveren',
  integrations: 'reserveren',
  insights: 'resultaat',
  market: 'markt',
  marketing: 'zichtbaarheid',
  promotions: 'zichtbaarheid',
  settings: 'instellingen',
  invoices: 'facturen',
  billing: 'facturen',
  'dish-confirmation': 'pagina',
  optimization: 'analyse-13',
  evenementen: 'kalender',
  notifications: 'meldingen',
  account: 'account',
  team: 'team',
  info: 'gegevens',
};

export function resolveKey(id: string | null | undefined): string {
  if (!id) return 'vandaag';
  if (KNOWN.has(id)) return id;
  return ALIASES[id] ?? 'vandaag';
}

export const pathOf = (k: string) => '/eigenaar/' + k;

/** Extra search words per key for the Alle functies list. */
export const KEYWORDS: Record<string, string> = {
  pagina: 'bekend om menu bevestigen gerecht',
  gasten: 'review antwoorden beantwoorden',
  profiel: 'adres telefoon naam beschrijving',
  zichtbaarheid: 'promoties mijn pakketten Founding Partner',
  resultaat: 'inzichten cijfers statistieken',
  prive: 'feedback QR inbox',
  reserveren: 'reserveringslink integraties',
  vandaag: 'overzicht',
  account: 'wachtwoord uitloggen',
  deel: 'social bericht',
  meldingen: 'weekrapport',
  terug: 'loyaliteit',
  claim: 'verifieer restaurant zoeken',
  aanmelden: 'nieuw restaurant toevoegen',
};
