// Global setup for playwright.echt.config.ts: refill the isolated test project and sign in the test admin
// through the auth API (no password field), then store the session for the browser.
import fs from 'node:fs';
import { reset, seed } from './seed-testproject.mjs';

export default async function setup() {
  const { TEST_SUPABASE_URL: url, TEST_SUPABASE_ANON_KEY: anon, TEST_ADMIN_PASSWORD: password, ECHT_STATE: out } = process.env;
  if (process.env.ECHT_NO_RESET !== '1') {
    await reset();
    const rep = await seed({ quiet: true });
    const bad = Object.entries(rep).filter(([, v]) => typeof v === 'string');
    if (bad.length) throw new Error('Testgegevens niet geladen: ' + JSON.stringify(bad));
  }

  const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST', headers: { apikey: anon, 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'beheer@test.example', password }),
  });
  const session = await res.json();
  if (!res.ok) throw new Error('Testbeheerder kan niet inloggen: ' + JSON.stringify(session));
  const ref = new URL(url).hostname.split('.')[0];
  fs.writeFileSync(out, JSON.stringify({
    cookies: [],
    origins: [{ origin: `http://localhost:${process.env.ECHT_PORT ?? '8087'}`, localStorage: [
      { name: `sb-${ref}-auth-token`, value: JSON.stringify(session) },
      { name: 'dl_cookie_consent_v1', value: 'necessary' },
      { name: 'dl_cookie_consent_v1_date', value: new Date().toISOString() },
    ] }],
  }), { mode: 0o600 });
}
