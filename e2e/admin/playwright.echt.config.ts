import { defineConfig } from '@playwright/test';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');

// Admin proofs against an ISOLATED Supabase test project (real schema, RLS, functions and edge functions,
// fixture data only). Mail, Stripe and SMS keys are not set there, so nothing is sent or charged.
// Env: TEST_SUPABASE_URL, TEST_SUPABASE_ANON_KEY, TEST_SUPABASE_SERVICE_KEY, TEST_ADMIN_PASSWORD, ECHT_STATE (session file outside the repo).
const { TEST_SUPABASE_URL: URL_ = '', TEST_SUPABASE_ANON_KEY: ANON = '', ECHT_STATE = '', ECHT_PORT = '8087' } = process.env;
// Several runs may share the test project at once: each uses its own ECHT_PORT and ECHT_STATE, and with
// ECHT_NO_RESET=1 the setup only signs in (tests then work on their own rows, see echt-setup.mjs).
if (!URL_ || URL_.includes('uktafmxojymsojqewzuy')) throw new Error('Zet TEST_SUPABASE_URL op het geïsoleerde testproject');

export default defineConfig({
  testDir: '.',
  testMatch: 'echt-*.spec.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  globalSetup: path.join(import.meta.dirname, 'echt-setup.mjs'),
  outputDir: path.join(ROOT, `test-results/echt-${ECHT_PORT}`),
  reporter: [['list'], ['json', { outputFile: path.join(ROOT, `test-results/admin-echt-results-${ECHT_PORT}.json`) }]],
  use: {
    baseURL: `http://localhost:${ECHT_PORT}`,
    channel: 'chrome',
    storageState: ECHT_STATE,
    locale: 'nl-NL',
    timezoneId: 'Europe/Amsterdam',
  },
  webServer: [{
    command: `./node_modules/.bin/vite --port ${ECHT_PORT} --strictPort`,
    cwd: ROOT,
    url: `http://localhost:${ECHT_PORT}`,
    reuseExistingServer: false,
    env: { VITE_SUPABASE_URL: URL_, VITE_SUPABASE_PUBLISHABLE_KEY: ANON, VITE_SUPABASE_PROJECT_ID: new URL(URL_).hostname.split('.')[0] },
  }],
});
