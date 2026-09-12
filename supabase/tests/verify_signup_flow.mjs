/**
 * Walk the whole registration flow the way the app does.
 *
 *   node supabase/tests/verify_signup_flow.mjs
 *
 * Sign up, verify the OTP, read the profile the trigger created, then sign in
 * again with the new credentials. Also checks the part that matters most:
 * that a client asking to be an ADMIN does not become one.
 *
 * Cleans up after itself with the service role.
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

const URL = client.EXPO_PUBLIC_SUPABASE_URL;
const ANON = client.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const CODE = '123456';

const admin = createClient(URL, server.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) { passed += 1; console.log(`  PASS  ${name}`); }
  else { failed += 1; console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`); }
}

async function removeByPhone(phone) {
  const { data } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
  const hit = data?.users.find((u) => u.phone === phone.replace('+', ''));
  if (hit) await admin.auth.admin.deleteUser(hit.id);
}

/** Register, verify, and report what came back. */
async function register(phone, requestedRole, name) {
  await removeByPhone(phone);

  const sb = createClient(URL, ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error: signUpError } = await sb.auth.signUp({
    phone,
    password: 'DemoAccount2026',
    options: {
      data: {
        role: requestedRole,
        full_name: name,
        phone,
        preferred_language: 'en',
      },
    },
  });
  if (signUpError) return { stage: 'signUp', error: signUpError.message };

  const { data: verified, error: verifyError } = await sb.auth.verifyOtp({
    phone,
    token: CODE,
    type: 'sms',
  });
  if (verifyError) return { stage: 'verifyOtp', error: verifyError.message };

  const { data: profile, error: profileError } = await sb
    .from('profiles')
    .select('full_name, role, phone, verification_status, account_status')
    .eq('id', verified.user.id)
    .single();
  if (profileError) return { stage: 'profile', error: profileError.message };

  return { sb, profile, session: verified.session };
}

console.log('registration flow\n');

const trader = await register('+254794935317', 'TRADER', 'Hassan Ali');

if (trader.error) {
  check(`register a trader (${trader.stage})`, false, trader.error);
} else {
  check('sign-up succeeds without an SMS provider', true);
  check('OTP verification issues a session', trader.session !== null);
  check('the trigger created a profile', trader.profile !== undefined);
  check(
    'the requested role was honoured',
    trader.profile.role === 'TRADER',
    `got ${trader.profile.role}`,
  );
  check('the name was carried through', trader.profile.full_name === 'Hassan Ali');
  check('the account is active', trader.profile.account_status === 'ACTIVE');

  // Sign in again, which is what the user does next time they open the app.
  const fresh = createClient(URL, ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: loginError } = await fresh.auth.signInWithPassword({
    phone: '+254794935317',
    password: 'DemoAccount2026',
  });
  check('the new account can log in afterwards', loginError === null, loginError?.message);
}

console.log('\nprivilege escalation\n');

const sneaky = await register('+254700000001', 'ADMIN', 'Escalation Attempt');
if (sneaky.error) {
  check(`asking for ADMIN at sign-up (${sneaky.stage})`, false, sneaky.error);
} else {
  check(
    'a client asking to be ADMIN is made a FARMER',
    sneaky.profile.role === 'FARMER',
    `got ${sneaky.profile.role}`,
  );
}

// Leave the project as we found it.
await removeByPhone('+254700000001');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
