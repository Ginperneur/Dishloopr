import { createContext, useContext, useRef, type ComponentType, type ReactNode } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { ArrowRight, ArrowUpRight, CheckCircle2, ChevronRight, CircleAlert, FolderOpen, ListFilter, LoaderCircle, RefreshCw, X, type LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Table } from '@/components/ui/table';
import { Button, type ButtonProps } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { optimizedImage } from '@/lib/imageUrl';

/** Shared by every admin screen: navigation, the open restaurant, refresh and dialogs. */
export interface AdminApi {
  /** Open a destination by id, optionally with a query string (`?f=geen-website`). */
  go: (id: string, query?: string) => void;
  /** Open a restaurant page on a tab. */
  openRestaurant: (id: string, tab?: string) => void;
  openUser: (user: unknown) => void;
  /** Refresh the shared counts and lists after a change. */
  changed: () => void;
  /** Element the admin dialogs portal into, so the scoped styles reach them. */
  portal: HTMLElement | null;
}
export const AdminContext = createContext<AdminApi | null>(null);
export const useAdmin = () => {
  const api = useContext(AdminContext);
  if (!api) throw new Error('useAdmin outside the admin shell');
  return api;
};

export const fmt = (n: number) => n.toLocaleString('nl-NL');
export const money = (cents: number) => '€ ' + (cents / 100).toLocaleString('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const shortDate = (iso: string) => new Date(iso).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' }).replace('.', '');
export const clock = (iso: string) => new Date(iso).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });

type BProps = Omit<ButtonProps, 'size' | 'variant'> & { i?: LucideIcon; kind?: string };
export function B({ i: I, kind = '', children, className = '', ...props }: BProps) {
  return (
    <Button size="sm" variant="ghost" className={'btn ' + kind + ' ' + className} {...props}>
      {I && <I size={16} />}
      {children}
    </Button>
  );
}

export function Icon({ i: I, label, ...props }: { i: LucideIcon; label: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className="icon" title={label} aria-label={label} {...props}>
      <I size={18} />
    </button>
  );
}

export function Tag({ t = 'grey', children }: { t?: string; children: ReactNode }) {
  return <Badge className={'tag ' + t}>{children}</Badge>;
}
export const Fresh = () => <Tag t="blue">nieuw</Tag>;

export const STATUSES = ['Te laat', 'Vandaag', 'Op tijd', 'Open', 'Achterstand', 'Leeg'] as const;
export type QueueStatus = (typeof STATUSES)[number];
const TONES = ['red', 'amber', 'green', 'grey', 'grey', 'grey'];
export function Status({ s }: { s: QueueStatus }) {
  return (
    <Tag t={TONES[STATUSES.indexOf(s)]}>
      <span className="dot" />
      {s}
    </Tag>
  );
}

export function TabsBar({ list, value, set }: { list: [string, string][]; value: string; set: (k: string) => void }) {
  return (
    <Tabs value={value} onValueChange={set}>
      <TabsList className="tabs" aria-label="Onderdelen">
        {list.map(([k, label]) => (
          <TabsTrigger className="tab" value={k} key={k}>{label}</TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

export function Head({ title, sub, children }: { title: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="head flex items-center justify-between flex-wrap gap-3">
      <div>
        <h1>{title}</h1>
        {sub && <div className="muted mt-1">{sub}</div>}
      </div>
      <div className="flex items-center flex-wrap gap-2">{children}</div>
    </div>
  );
}

export function Grid({ columns, rows }: { columns: ReactNode[]; rows: ReactNode[][] }) {
  return (
    <Table className="tbl">
      <thead>
        <tr>{columns.map((x, i) => <th key={i}>{x}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((row, j) => (
          <tr key={j}>{row.map((x, i) => <td key={i}>{x}</td>)}</tr>
        ))}
      </tbody>
    </Table>
  );
}

export function Box({ title, extra, children, cls = '' }: { title?: ReactNode; extra?: ReactNode; children?: ReactNode; cls?: string }) {
  return (
    <Card className={'box ' + cls}>
      {title && (
        <div className="boxhead">
          <h2>{title}</h2>
          {extra}
        </div>
      )}
      {children}
    </Card>
  );
}

export function Label({ title, children }: { title: ReactNode; children: ReactNode }) {
  return <label className="label">{title}{children}</label>;
}

export function Tick({ checked, onChange, label, disabled }: { checked: boolean; onChange: () => void; label: string; disabled?: boolean }) {
  return <input className="tick" type="checkbox" aria-label={label} checked={checked} disabled={disabled} onChange={onChange} />;
}

/** Loading, error and empty states of Vandaag and Restaurants. An error is never shown as empty. */
export function State({ v, today = false, retry, message }: { v: 'laden' | 'fout' | 'leeg'; today?: boolean; retry?: () => void; message?: string }) {
  const load = v === 'laden', err = v === 'fout';
  const I = load ? LoaderCircle : err ? CircleAlert : today ? CheckCircle2 : ListFilter;
  return (
    <Box>
      <div className="blank" role={err ? 'alert' : 'status'}>
        <I size={34} className={load ? 'animate-spin' : err ? 'bad' : 'good'} />
        <h2>{load ? 'Gegevens laden…' : err ? 'Laden mislukt' : today ? 'Alle wachtrijen zijn leeg' : 'Geen restaurants gevonden'}</h2>
        {load ? (
          <div className="skeleton">{[0, 1, 2, 3].map((n) => <div key={n} />)}</div>
        ) : (
          <p>{err ? message || 'De gegevens zijn niet beschikbaar. Probeer het opnieuw.' : today ? 'Ook de achterstanden zijn weggewerkt.' : 'Pas je zoekopdracht aan of wis de filters.'}</p>
        )}
        {!load && retry && (
          <B i={RefreshCw} onClick={retry}>{err ? 'Opnieuw proberen' : today ? 'Werklijst vernieuwen' : 'Filters wissen'}</B>
        )}
      </div>
    </Box>
  );
}

export function Metrics({ items }: { items: [ReactNode, ReactNode, ReactNode?, (() => void)?][] }) {
  return (
    <Box cls="metrics">
      {items.map(([t, v, a, action], i) => (
        <div key={i}>
          <span className="muted">{t}</span>
          {action ? (
            <button type="button" className="statlink" onClick={action} aria-label={'Bekijk ' + (typeof t === 'string' ? t : '')}>
              <strong>{v}</strong>
              <ArrowUpRight size={16} />
            </button>
          ) : (
            <strong>{v}</strong>
          )}
          {a && <small>{a}</small>}
        </div>
      ))}
    </Box>
  );
}

export const meta = (t: ReactNode, x: ReactNode) => (
  <div className="meta"><span>{t}</span><strong>{x}</strong></div>
);
export const pair = (a: ReactNode, b?: ReactNode) => (
  <div className="pair"><b>{a}</b>{b != null && b !== '' && <small>{b}</small>}</div>
);

export function Drill({ to, query, children }: { to: string; query?: string; children: ReactNode }) {
  const { go } = useAdmin();
  return (
    <button type="button" className="link" onClick={() => go(to, query)}>
      {children}
      <ArrowRight size={14} />
    </button>
  );
}

export function Tile({ title, desc, onClick, i: I = FolderOpen }: { title: ReactNode; desc?: ReactNode; onClick: () => void; i?: LucideIcon }) {
  return (
    <button type="button" className="tile" onClick={onClick}>
      <I size={20} />
      {pair(title, desc)}
      <ChevronRight size={17} />
    </button>
  );
}

/** A restaurant thumbnail and name that opens its page. */
export function Place({ id, name, sub, pic }: { id: string; name: string; sub?: ReactNode; pic?: string | null }) {
  const { openRestaurant } = useAdmin();
  return (
    <button type="button" className="place" onClick={() => openRestaurant(id)}>
      <Thumb src={pic} />
      {pair(name, sub)}
    </button>
  );
}

/** A small restaurant photo, resized by storage; a grey square when there is none. */
export const Thumb = ({ src }: { src?: string | null }) =>
  src ? <img alt="" width={40} height={40} src={optimizedImage(src, { width: 80 })} /> : <span className="noimg" aria-hidden="true" />;

/**
 * The admin dialog: the shadcn dialog parts, portalled inside the admin root so the approved
 * styles apply, with focus and Escape handled by Radix.
 */
export function AdminDialog({ open, onOpenChange, title, type = '', children, onOpenAutoFocus, onCloseAutoFocus }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: ReactNode; type?: string; children: ReactNode;
  onOpenAutoFocus?: (e: Event) => void; onCloseAutoFocus?: (e: Event) => void;
}) {
  const { portal } = useAdmin();
  // Remember what had focus when the dialog opened, so closing always returns there (Radix lost it to <body> here).
  const opener = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  if (open && !wasOpen.current) opener.current = document.activeElement as HTMLElement | null;
  wasOpen.current = open;
  const restoreFocus = (e: Event) => {
    if (onCloseAutoFocus) return onCloseAutoFocus(e);
    if (opener.current?.isConnected && opener.current !== document.body) { e.preventDefault(); opener.current.focus({ preventScroll: true }); }
  };
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal container={portal}>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/80" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onOpenAutoFocus={onOpenAutoFocus}
          onCloseAutoFocus={restoreFocus}
          className={'fixed left-[50%] top-[50%] z-50 grid w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border bg-card p-6 shadow-lg sm:rounded-lg dialog ' + type}
        >
          <DialogPrimitive.Title className="dialogtitle" tabIndex={-1}>{title}</DialogPrimitive.Title>
          {children}
          <DialogPrimitive.Close className="absolute right-4 top-4 rounded-sm opacity-70 hover:opacity-100">
            <X className="h-4 w-4" />
            <span className="sr-only">Sluiten</span>
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** Wraps an existing admin tool so it keeps its own, tested screen inside the new frame. */
export function ToolFrame({ children }: { children: ReactNode }) {
  return <div className="legacy">{children}</div>;
}

export type IconType = ComponentType<{ size?: number }>;

/** Horizontal bars, scaled to the largest value. */
export function Bars({ data }: { data: [ReactNode, number][] }) {
  const max = Math.max(1, ...data.map((x) => x[1]));
  return (
    <div className="bars">
      {data.map(([s, n], i) => (
        <div key={i}>
          <b>{s}</b>
          <span><i style={{ width: (100 * n) / max + '%' }} /></span>
          <b>{fmt(n)}</b>
        </div>
      ))}
    </div>
  );
}
