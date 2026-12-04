import { Suspense, useEffect, useState, type ReactNode } from 'react';

interface KeepAliveProps {
  /** Id of the screen to show. */
  active: string;
  /** Bump a screen's number to remount it (fresh data). */
  versions?: Record<string, number>;
  /** How many recently visited screens stay mounted. */
  max?: number;
  render: (id: string) => ReactNode;
}

/**
 * Keeps the last few visited screens mounted but hidden, so going back to one shows it at once
 * with its scroll position, filters and loaded data intact instead of fetching everything again.
 * ponytail: hidden screens keep their own polling running; max bounds that cost.
 */
export function KeepAlive({ active, versions = {}, max = 6, render }: KeepAliveProps) {
  const [ids, setIds] = useState<string[]>([active]);
  useEffect(() => {
    setIds((prev) => [active, ...prev.filter((i) => i !== active)].slice(0, max));
  }, [active, max]);
  const shown = ids.includes(active) ? ids : [active, ...ids];

  return (
    <>
      {shown.map((id) => (
        <div key={`${id}:${versions[id] ?? 0}`} hidden={id !== active}>
          <Suspense fallback={<SectionSkeleton />}>{render(id)}</Suspense>
        </div>
      ))}
    </>
  );
}

export function SectionSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Laden">
      <div className="h-8 w-48 rounded bg-muted animate-pulse" />
      <div className="h-24 rounded-lg bg-muted animate-pulse" />
      <div className="h-24 rounded-lg bg-muted animate-pulse" />
    </div>
  );
}
