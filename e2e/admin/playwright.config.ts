import { defineConfig } from '@playwright/test';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');

// Admin tests run against a local Supabase stand-in (mock-supabase.mjs): no production data,
// mail or payment is ever touched. The reference mockup is served for paired screenshots.
const MOCK = 'http://127.0.0.1:54398';
const PICS = process.env.ADMIN_PICS ?? '';
const REF = process.env.ADMIN_REF_DIR ?? '';

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  reporter: [['list'], ['json', { outputFile: path.join(ROOT, 'test-results/admin-results.json') }]],
  use: {
    baseURL: 'http://localhost:8085',
    channel: 'chrome',
    storageState: path.join(import.meta.dirname, 'auth-state.json'),
    locale: 'nl-NL',
    timezoneId: 'Europe/Amsterdam',
  },
  webServer: [
    { command: `node mock-supabase.mjs 54398 ${PICS}`, url: MOCK + '/__log', reuseExistingServer: false },
    {
      command: './node_modules/.bin/vite --port 8085 --strictPort',
      cwd: ROOT,
      url: 'http://localhost:8085',
      reuseExistingServer: false,
      env: { VITE_SUPABASE_URL: MOCK, VITE_SUPABASE_PUBLISHABLE_KEY: 'test-anon-key', VITE_SUPABASE_PROJECT_ID: 'test' },
    },
    ...(REF ? [{ command: `python3 -m http.server 8088 --bind 127.0.0.1 --directory ${REF}`, url: 'http://127.0.0.1:8088/Dishloopr-Admin.html', reuseExistingServer: true }] : []),
  ],
});
