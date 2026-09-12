/**
 * Registering with an email must make that email usable for password reset.
 *
 *   node supabase/tests/verify_email_capture.mjs
 *
 * The sign-up form has always collected an email, but `signUp` takes a phone
 * OR an email as the identifier, so the address went nowhere. Accounts created
 * in the app had none, and password reset — which is by email — could never
 * find them. Nothing failed loudly; the reset endpoint stays silent by design
 * so it cannot be used to discover who is registered.
 *
 * This reproduces the app's exact sequence and then checks both stores.
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..', '..');

function loadEnv(path) {
  const out = {};
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (m) out[m[1]] = m[2].trim().replace(/^"(.*)"$/, '$1');
  }
  return out;
}

const server = loadEnv(resolve(root, '.env.server'));
const client = loadEnv(resolve(root, 'apps', 'mobile', '.env'));

const admin = createClient(server.SUPABASE_URL, server.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) { passed += 1; console.log(`  PASS  ${name}`); }
  else { failed += 1; console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`); }
}

const phone = '+254700000003';
const email = `capture.test.${Date.now()}@buralivestock.demo`;

// Start clean.
const { data: before } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
const stale = before.users.find((u) => u.phone === phone.replace('+', ''));
if (stale) await admin.auth.admin.deleteUser(stale.id);

const sb = createClient(
  client.EXPO_PUBLIC_SUPABASE_URL,
  client.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

// 1. Exactly what SupabaseAuthApi.signUp does.
const { data: signed, error: signUpError } = await sb.auth.signUp({
  phone,
  password: 'CaptureTest2026',
  options: {
    data: { role: 'FARMER', full_name: 'Capture Test', phone, preferred_language: 'en' },
  },
});

if (signUpError || signed.session === null) {
  console.log(`  FAIL  sign-up — ${signUpError?.message ?? 'no session'}`);
  process.exit(1);
}
check('sign-up issues a session immediately', true);

// 2. Then attachEmail: the auth record, then the profile.
const { error: updateError } = await sb.auth.updateUser({ email });
check('the email is accepted onto the auth account', updateError === null, updateError?.message);

await sb.from('profiles').update({ email }).eq('id', signed.user.id);

// 3. Check both stores, with the service role so RLS cannot mask a miss.
const { data: authUser } = await admin.auth.admin.getUserById(signed.user.id);
check(
  'the address is held pending confirmation, not silently applied',
  (authUser.user?.email ?? '') === '' && authUser.user?.new_email === email,
  `email=${authUser.user?.email ?? 'null'} new_email=${authUser.user?.new_email ?? 'null'}`,
);

const { data: profile } = await admin
  .from('profiles')
  .select('email, phone, role')
  .eq('id', signed.user.id)
  .single();
check('the profile carries the email (the app reads this)', profile?.email === email,
  `got ${profile?.email ?? 'null'}`);
check('the phone is still the primary identifier', profile?.phone === phone);
check('the requested role was honoured', profile?.role === 'FARMER');

// 4. Reset always reports success, even for an address it does not know —
// that is deliberate, so the endpoint cannot be used to discover who is
// registered. It therefore proves delivery of nothing, and is not asserted.
const { error: resetError } = await sb.auth.resetPasswordForEmail(email);
check('requesting a reset is accepted', resetError === null, resetError?.message);

await admin.auth.admin.deleteUser(signed.user.id);
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
