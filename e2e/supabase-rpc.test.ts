import { describe, expect, test } from 'bun:test';
import { Glob } from 'bun';
import { createClient } from '@supabase/supabase-js';

// `const rpc = supabase.rpc` loses `this`: the call throws before any request leaves the browser.
describe('supabase.rpc', () => {
  test('a stored reference only works when bound', async () => {
    let requests = 0;
    const client = createClient('http://localhost:1', 'x', {
      global: { fetch: (async () => { requests++; return new Response('null', { headers: { 'content-type': 'application/json' } }); }) as unknown as typeof fetch },
    });
    const loose = client.rpc as unknown as (fn: string) => PromiseLike<unknown>;
    expect(() => loose('x')).toThrow();
    expect(requests).toBe(0);
    await client.rpc.bind(client)('x' as never);
    expect(requests).toBe(1);
  });

  test('no source file stores supabase.rpc without bind', async () => {
    const loose: string[] = [];
    for await (const file of new Glob('src/**/*.{ts,tsx}').scan('.')) {
      if (/=\s*supabase\.rpc(?!\s*[.(])/.test(await Bun.file(file).text())) loose.push(file);
    }
    expect(loose).toEqual([]);
  });
});
