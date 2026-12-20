// Small public blocks of the approved owner mockup (bron/app.jsx: paidLabel, founding, to), with real
// links and the real Founding Partner terms from src/lib/paidPricing.ts.
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BadgeCheck } from 'lucide-react';
import { Tag } from '@/components/eigenaar/ui';
import { PAID_EXPLAINED_PATH } from '@/lib/paidPlacements';
import { sellsWebPackages } from '@/lib/native';
import { FOUNDING_MIN_MONTHS, PRICES, euroCents, foundingWindowOpen } from '@/lib/paidPricing';

/** The mockup's paidLabel(): the Betaald tag plus "Waarom zie ik dit?". */
export function PaidLabelTag({ href = PAID_EXPLAINED_PATH }: { href?: string }) {
  return (
    <div className="paidLabel">
      <Tag t="warm">Betaald</Tag>
      {href.startsWith('#')
        ? <a className="link" href={href}>Waarom zie ik dit?</a>
        : <Link className="link" to={href}>Waarom zie ik dit?</Link>}
    </div>
  );
}

/** The mockup's to(): a text link with an arrow, as a real link so crawlers follow it. */
export function ToLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link className="link" to={to}>
      {children}
      <ArrowRight size={15} />
    </Link>
  );
}

/** The mockup's founding block, only while the Founding Partner window is open. */
export function FoundingBlock() {
  // A call to buy outside the app store: never in the apps.
  if (!foundingWindowOpen() || !sellsWebPackages()) return null;
  return (
    <div className="founding">
      <BadgeCheck size={23} />
      <div>
        <b>Founding Partner</b>
        <p>
          Koop Uitgelicht vóór 5 januari 2027 bij een looptijd van minimaal {FOUNDING_MIN_MONTHS} maanden. Je betaalt
          dan {euroCents(PRICES.uitgelicht.founding)} per maand of {euroCents(PRICES.uitgelicht.foundingYear)} per jaar, excl. btw,
          tot en met 31 december 2027. In die periode valt je plek buiten de veiling. Je houdt de status Founding Partner.
        </p>
      </div>
    </div>
  );
}

/** The mockup's bidnote with a Price block. */
export function BidNote({ label, amount, period, note }: { label: string; amount: string; period: string; note: string }) {
  return (
    <div className="bidnote">
      <b>{label}</b>
      <div className="price">
        <strong>{amount}</strong>
        <span>{period}</span>
        <small>{note}</small>
      </div>
    </div>
  );
}
