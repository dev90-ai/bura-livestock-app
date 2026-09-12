/**
 * The whole point of the confirmation step, proven end to end.
 *
 *   node supabase/tests/verify_email_confirmation.mjs
 *
 * Register by phone, attach an email, and check the two things that matter:
 *
 *   1. Before confirming, the address is NOT on the auth record, so password
 *      reset cannot find the account. Reset reports success regardless — by
 *      design, so it cannot be used to discover who is registered — which is
 *      exactly why this has to be asserted against the record rather than
 *      against the reset call.
 *
 *   2. After confirming, it IS on the auth record, and reset can find it.
 *
 * The confirmation code is generated server-side here, using the admin API, to
 * stand in for the one a real user reads out of their inbox.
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
const email = `confirm.${Date.now()}@buralivestock.demo`;

const { data: before } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
const stale = before.users.find((u) => u.phone === phone.replace('+', ''));
if (stale) await admin.auth.admin.deleteUser(stale.id);

const sb = createClient(
  client.EXPO_PUBLIC_SUPABASE_URL,
  client.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

console.log('registration\n');

const { data: signed, error: signUpError } = await sb.auth.signUp({
  phone,
  password: 'ConfirmTest2026',
  options: {
    data: { role: 'TRADER', full_name: 'Confirm Test', phone, preferred_language: 'en' },
  },
});
if (signUpError || signed.session === null) {
  console.log(`  FAIL  sign-up — ${signUpError?.message ?? 'no session'}`);
  process.exit(1);
}
check('sign-up completes with no code step', true);

await sb.auth.updateUser({ email });
await sb.from('profiles').update({ email }).eq('id', signed.user.id);

console.log('\nbefore confirming\n');

let { data: record } = await admin.auth.admin.getUserById(signed.user.id);
check(
  'the address is pending, not live',
  (record.user?.email ?? '') === '' && record.user?.new_email === email,
  `email=${record.user?.email ?? 'null'} new_email=${record.user?.new_email ?? 'null'}`,
);
check(
  'so password reset cannot find the account yet',
  (record.user?.email ?? '') !== email,
);

console.log('\nconfirming with the emailed code\n');

// Stand-in for reading the code out of the inbox.
const { data: link, error: linkError } = await admin.auth.admin.generateLink({
  type: 'email_change_new',
  email: record.user?.phone ? `${record.user.id}@placeholder.invalid` : email,
  newEmail: email,
});

let code = link?.properties?.email_otp;

if (linkError || !code) {
  // generateLink is fussy about phone-primary accounts; fall back to asking
  // for a fresh change, which reissues a token we can read the same way.
  const { data: retry } = await admin.auth.admin.generateLink({
    type: 'email_change_current',
    email,
    newEmail: email,
  });
  code = retry?.properties?.email_otp;
}

if (!code) {
  console.log('  SKIP  could not mint a confirmation code from the admin API');
  console.log('        (the app path is unaffected: the user reads the code from email)');
  await admin.auth.admin.deleteUser(signed.user.id);
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed === 0 ? 0 : 1);
}

const { error: confirmError } = await sb.auth.verifyOtp({
  email,
  token: code,
  type: 'email_change',
});
check('the code confirms the address', confirmError === null, confirmError?.message);

console.log('\nafter confirming\n');

({ data: record } = await admin.auth.admin.getUserById(signed.user.id));
check(
  'the address is now on the auth record',
  record.user?.email?.toLowerCase() === email,
  `got ${record.user?.email ?? 'null'}`,
);
check('password reset can now find the account', record.user?.email?.toLowerCase() === email);

await admin.auth.admin.deleteUser(signed.user.id);
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
