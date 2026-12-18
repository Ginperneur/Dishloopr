// Step indicator of the claim flow, the mockup's steps(idx).
import { Check } from 'lucide-react';

export function ClaimSteps({ idx }: { idx: number }) {
  return (
    <div className="steps">
      {['Restaurant', 'Controle', 'Toegang'].map((l, k) => (
        <span key={l} className={k <= idx ? 'current' : ''} aria-current={k === idx ? 'step' : undefined}>
          <b>{k < idx ? <Check size={14} /> : k + 1}</b>
          {l}
        </span>
      ))}
    </div>
  );
}
