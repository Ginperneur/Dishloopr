// Runs the clean-dish-synonyms edge function until no suspect dishes are left.
// Usage: SUPABASE_URL=... SUPABASE_ANON_KEY=... ADMIN_TOKEN=<access token of an admin> node scripts/clean-dish-synonyms.mjs
const { SUPABASE_URL, SUPABASE_ANON_KEY, ADMIN_TOKEN } = process.env;
if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !ADMIN_TOKEN) throw new Error('Set SUPABASE_URL, SUPABASE_ANON_KEY and ADMIN_TOKEN');

let total = 0, changed = 0, removed = 0, idle = 0;
while (idle < 3) {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/clean-dish-synonyms`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${ADMIN_TOKEN}`, apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ dryRun: false }),
  });
  const out = await res.json();
  if (!res.ok) throw new Error(`${res.status} ${JSON.stringify(out)}`);
  total += out.processed; changed += out.changed; removed += out.removed;
  console.log(`beoordeeld ${total}, gewijzigd ${changed}, synoniemen weg ${removed}, mislukte batches ${out.failedBatches}`);
  // Three empty rounds in a row: done, or only batches the model keeps failing on are left.
  idle = out.processed === 0 ? idle + 1 : 0;
  if (out.processed === 0 && out.failedBatches === 0) break;
}
