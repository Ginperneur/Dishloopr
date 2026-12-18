// Offer list and starting prices of the approved owner mockup (handover bron/aanbod.js). Copy and order
// follow the mockup; every amount comes from the app's own price sources, never from the mockup's examples.
import { PRICES, euroCents } from '@/lib/paidPricing';
import { OWNER_PRO_PRICES } from '@/lib/proPricing';

export type Key = 'gratis' | 'pro' | 'groei' | 'dominant' | 'uit' | 'top' | 'collectie' | 'stad' | 'nieuws' | 'event' | 'tags' | 'vraag' | 'menu';

/** [name, what you get, unit], as in the mockup's aanbod list. */
export const AANBOD: Record<Key, [string, string, string]> = {
  gratis: ['Gratis', 'Je pagina claimen, je menu bijhouden en zelf antwoorden op reviews.', 'zonder abonnement'],
  pro: ['Owner Pro', 'Meer inzicht, hulp bij reviews, vijf gerechten onder Bekend om en toegang voor je team.', 'per maand'],
  groei: ['Groei', 'Uitgelicht op één pagina, Pro, een evenement per maand en één Collectieplek.', 'per maand'],
  dominant: ['Dominant', 'Topplek, Pro, Vraag doorsturen, een nieuwsbriefplaatsing, een evenement en twee collectieplekken.', 'per maand'],
  uit: ['Uitgelicht', 'Een van de drie betaalde plekken onder de Topplek, per gerecht en stad.', 'per maand'],
  top: ['Topplek', 'De bovenste betaalde plek voor één gerecht in jouw stad. Je doet een bod.', 'per maand'],
  collectie: ['Collectieplek', 'Bovenaan een collectie in je stad of in heel Nederland.', 'per maand per stad'],
  stad: ['Stadsspotlight', 'Een week op de homepage van je stad en de stadspagina.', 'per week'],
  nieuws: ['Nieuwsbrief', 'Een plaatsing in de nieuwsbrief van je stad.', 'per 1.000 lezers'],
  event: ['Evenement', 'Een evenement op je eigen pagina en in de agenda van je stad.', 'per maand per evenement'],
  tags: ['Tags', 'Kenmerken voor de zoekfilters. Eén tag is gratis. Extra tags zijn inbegrepen bij Pro.', 'per extra tag per maand'],
  vraag: ['Vraag doorsturen', 'Bied op een plek voor doorverwijzingen als een ander restaurant vol of gesloten is.', 'via een bod'],
  menu: ['Menuservice', 'Laat je menu invoeren en vertalen, inclusief een QR-menu.', 'per maand'],
};

/** Paid places carry the Betaald label (mockup `plek`). */
export const PAID: Key[] = ['uit', 'top', 'groei', 'dominant', 'collectie', 'stad', 'nieuws', 'vraag'];
/** Prices that depend on the page, shown as "Vanaf" (mockup `basePrice`). */
export const BASE: Key[] = ['uit', 'top', 'groei', 'dominant', 'collectie'];

// ponytail: the extra-tag price lives only in create-tag-checkout (unit_amount 500) and TagManager;
// move it into paidPricing.ts when that shared file is next edited.
export const TAG_CENTS = 500;

/** Starting price per product in cents excl. btw; null means the price follows a bid (promo_market_status). */
export const START_CENTS: Record<Key, number | null> = {
  gratis: 0,
  pro: OWNER_PRO_PRICES.monthly.amount * 100,
  groei: PRICES.uitgelicht.from + PRICES.groei.surcharge,
  dominant: PRICES.topplek.from + PRICES.dominant.surcharge,
  uit: PRICES.uitgelicht.from,
  top: PRICES.topplek.from,
  collectie: PRICES.collectie.city,
  stad: PRICES.spotlightWeek,
  nieuws: PRICES.newsletterPer1000,
  event: PRICES.event,
  tags: TAG_CENTS,
  vraag: null,
  menu: PRICES.menuMonth,
};

/** The mockup writes amounts as "€ 99". */
export const geld = (cents: number) => euroCents(cents).replace('€', '€ ');
