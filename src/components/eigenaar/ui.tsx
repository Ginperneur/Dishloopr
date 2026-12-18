// Building blocks of the approved owner mockup (handover bron/app.jsx), with the same class names
// so eigenaar.css styles them exactly as in the reference.
import type { ComponentProps, ReactNode } from 'react';
import { ArrowRight, ChevronRight, Star, type LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

type IconT = LucideIcon;

export function B({ i: I, kind = '', children, ...props }: { i?: IconT; kind?: string } & ComponentProps<typeof Button>) {
  return (
    <Button className={'b ' + kind} {...props}>
      {I && <I size={18} />} {children}
    </Button>
  );
}

export function Icon({ i: I, title, ...props }: { i: IconT; title: string } & ComponentProps<'button'>) {
  return (
    <button className="ico" type="button" aria-label={title} title={title} {...props}>
      <I size={20} />
    </button>
  );
}

export function Tag({ t = '', children }: { t?: string; children: ReactNode }) {
  return <Badge className={'tag ' + t}>{children}</Badge>;
}

export function Box({ title, extra, children, cls = '' }: { title?: ReactNode; extra?: ReactNode; children?: ReactNode; cls?: string }) {
  return (
    <Card className={'box ' + cls}>
      {title && (
        <div className="boxtop">
          <h2>{title}</h2>
          {extra}
        </div>
      )}
      {children}
    </Card>
  );
}

export function Heading({ title, sub, children }: { title: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="heading">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children}
    </div>
  );
}

export function TabsBar({ list, value, set }: { list: [string, string][]; value: string; set: (v: string) => void }) {
  return (
    <Tabs value={value} onValueChange={set}>
      <TabsList className="tabs" aria-label="Onderdelen">
        {list.map(([k, l]) => (
          <TabsTrigger key={k} value={k} className="tab">
            {l}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

export function Row({ i: I, label, desc, action, tail, active, disabled }: {
  i?: IconT; label: ReactNode; desc?: ReactNode; action?: () => void; tail?: ReactNode; active?: boolean; disabled?: boolean;
}) {
  return (
    <button type="button" onClick={action} disabled={disabled} className={'row ' + (active ? 'active' : '')}>
      {I && <I size={19} />}
      <span className="grow">
        <b>{label}</b>
        {desc && <small>{desc}</small>}
      </span>
      {tail || <ChevronRight size={17} />}
    </button>
  );
}

export function Lines({ rows }: { rows: [ReactNode, ReactNode][] }) {
  return (
    <div className="lines">
      {rows.map(([t, v], i) => (
        <div key={i}>
          <span>{t}</span>
          <b>{v}</b>
        </div>
      ))}
    </div>
  );
}

export function Rating({ n = 5 }: { n?: number }) {
  return (
    <span className="stars" aria-label={n + ' van 5 sterren'}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} size={15} fill={i < n ? 'currentColor' : 'none'} />
      ))}
    </span>
  );
}

export function Photo({ src, name, line, small = false }: { src?: string | null; name: string; line: ReactNode; small?: boolean }) {
  return (
    <div className={'venue ' + (small ? 'mini' : '')}>
      {src ? <img alt="" src={src} /> : <span aria-hidden="true" className="noimg" />}
      <span>
        <b>{name}</b>
        <small>{line}</small>
      </span>
    </div>
  );
}

/** Text link with an arrow, the mockup's `to()`. */
export function To({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button className="link" type="button" onClick={onClick}>
      {children}
      <ArrowRight size={15} />
    </button>
  );
}

export function EmptyState({ i: I, h, t, b, fn }: { i: IconT; h: string; t: string; b: string; fn: () => void }) {
  return (
    <Box cls="empty">
      <div className="stack pad">
        <I size={34} />
        <h2>{h}</h2>
        <p>{t}</p>
        <B kind="primary" onClick={fn}>
          {b}
        </B>
      </div>
    </Box>
  );
}
