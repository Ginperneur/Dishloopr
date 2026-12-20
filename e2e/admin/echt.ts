// Helpers for proofs against the isolated test project: read and check database state with the
// test project's service key (never production), and refill fixtures between tests.
import { reset, seed } from './seed-testproject.mjs';

const URL_ = process.env.TEST_SUPABASE_URL!;
const KEY = process.env.TEST_SUPABASE_SERVICE_KEY!;
if (URL_.includes('uktafmxojymsojqewzuy')) throw new Error('Weigering: productie');
const H = { apikey: KEY, authorization: `Bearer ${KEY}`, 'content-type': 'application/json' };

/** GET rows: db('restaurants?id=eq.x&select=name'). */
export async function db<T = Record<string, unknown>>(query: string): Promise<T[]> {
  const res = await fetch(`${URL_}/rest/v1/${query}`, { headers: H });
  if (!res.ok) throw new Error(`${query}: ${res.status} ${await res.text()}`);
  return res.json();
}

/** POST one row: insert('claim_requests', { ... }). */
export async function insert(table: string, row: Record<string, unknown>): Promise<void> {
  const res = await fetch(`${URL_}/rest/v1/${table}`, { method: 'POST', headers: H, body: JSON.stringify(row) });
  if (!res.ok) throw new Error(`${table}: ${res.status} ${await res.text()}`);
}

/** Exact row count for a filter: count('restaurants', 'is_active=eq.true'). */
export async function count(table: string, filter = ''): Promise<number> {
  const res = await fetch(`${URL_}/rest/v1/${table}?select=*&${filter}`, { method: 'HEAD', headers: { ...H, prefer: 'count=exact' } });
  if (!res.ok) throw new Error(`${table}: ${res.status}`);
  return Number(res.headers.get('content-range')?.split('/')[1] ?? 0);
}

/** Insert or patch fixture rows for one test (service role bypasses RLS, so only use it to arrange, never to act). */
export async function arrange(table: string, rows: object | object[], method: 'POST' | 'PATCH' = 'POST', filter = ''): Promise<void> {
  const res = await fetch(`${URL_}/rest/v1/${table}${filter ? '?' + filter : ''}`, {
    method, headers: { ...H, prefer: 'return=minimal,resolution=merge-duplicates' }, body: JSON.stringify(rows),
  });
  if (!res.ok) throw new Error(`${table}: ${res.status} ${await res.text()}`);
}

export async function rpc<T = unknown>(fn: string, args: object = {}): Promise<T> {
  const res = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers: H, body: JSON.stringify(args) });
  if (!res.ok) throw new Error(`${fn}: ${res.status} ${await res.text()}`);
  return res.json();
}

/** Back to the fixture state: removes rows the tests created for fixture restaurants and reloads the fixtures. */
export async function refill(): Promise<void> {
  await reset();
  await seed({ quiet: true });
}
