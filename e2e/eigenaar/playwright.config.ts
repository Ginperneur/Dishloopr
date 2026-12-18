import { defineConfig } from '@playwright/test';
import path from 'node:path';

// Owner proofs against the ISOLATED Supabase test project (no mail, Stripe or SMS keys there).
// Env: TEST_SUPABASE_URL, TEST_SUPABASE_ANON_KEY, TEST_SUPABASE_SERVICE_KEY.
const { TEST_SUPABASE_URL: URL_ = '', TEST_SUPABASE_ANON_KEY: ANON = '', EIGENAAR_PORT = '8091' } = process.env;
if (!URL_ || URL_.includes('uktafmxojymsojqewzuy')) throw new Error('Zet TEST_SUPABASE_URL op het geïsoleerde testproject');
const ROOT = path.resolve(import.meta.dirname, '../..');

export default defineConfig({
  testDir: '.',
  workers: 1,
  timeout: 90_000,
  outputDir: path.join(ROOT, 'test-results/eigenaar'),
  use: { baseURL: `http://localhost:${EIGENAAR_PORT}`, channel: 'chrome', locale: 'nl-NL', timezoneId: 'Europe/Amsterdam' },
  webServer: [{
    command: `./node_modules/.bin/vite --port ${EIGENAAR_PORT} --strictPort`,
    cwd: ROOT,
    url: `http://localhost:${EIGENAAR_PORT}`,
    reuseExistingServer: false,
    env: { VITE_SUPABASE_URL: URL_, VITE_SUPABASE_PUBLISHABLE_KEY: ANON, VITE_SUPABASE_PROJECT_ID: new URL(URL_).hostname.split('.')[0] },
  }],
});
