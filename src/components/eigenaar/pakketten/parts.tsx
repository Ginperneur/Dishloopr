// Price block, paid label, field and Founding Partner block of the approved owner mockup
// (handover app.jsx: Price, paidLabel, Field, founding), with the mockup's class names.
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck } from 'lucide-react';
import { Tag } from '@/components/eigenaar/ui';
import { FOUNDING_MIN_MONTHS, FOUNDING_WINDOW_END } from '@/lib/paidPricing';
import { PAID_EXPLAINED_PATH } from '@/lib/paidPlacements';
import { AANBOD, BASE, START_CENTS, geld, type Key } from './aanbod';

export function Price({ value, unit, note = 'excl. btw' }: { value: string | null; unit?: string; note?: string }) {
  return (
    <div className="price">
      <strong>{value ?? 'Op bod'}</strong>
      {value != null && unit && <span>{unit}</span>}
      {note && <small>{note}</small>}
    </div>
  );
}

/** Price of a product in the overview: "Vanaf" for prices that differ per page. */
export const StartPrice = ({ k }: { k: Key }) => {
  const c = START_CENTS[k];
  return <Price value={c == null ? null : (BASE.includes(k) ? 'Vanaf ' : '') + geld(c)} unit={AANBOD[k][2]} />;
};

export function PaidLabel() {
  return (
    <div className="paidLabel">
      <Tag t="warm">Betaald</Tag>
      <Link className="link" to={PAID_EXPLAINED_PATH}>Waarom zie ik dit?</Link>
    </div>
  );
}

export function Field({ label, children }: { label: ReactNode; children: ReactNode }) {
  return <label className="field">{label}{children}</label>;
}

// The window closes at the end of FOUNDING_WINDOW_END, so "vóór" names the day after it.
const windowEnd = new Date(FOUNDING_WINDOW_END.getTime() + 1000).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Amsterdam' });

export function Founding() {
  return (
    <div className="founding">
      <BadgeCheck size={23} />
      <div>
        <b>Founding Partner</b>
        <p>
          Koop Uitgelicht vóór {windowEnd} bij een looptijd van minimaal {FOUNDING_MIN_MONTHS} maanden. Je houdt de status
          en krijgt korting tot en met 31 december 2027.
        </p>
      </div>
    </div>
  );
}
