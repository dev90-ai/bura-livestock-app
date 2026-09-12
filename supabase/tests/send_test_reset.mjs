/**
 * Send a real password-reset code, end to end.
 *
 *   node supabase/tests/send_test_reset.mjs [email]
 *
 * Reset emails only go to addresses that have an account — silently, so that
 * the endpoint cannot be used to discover who is registered. This creates an
 * account for the address if there is none, then asks for a reset exactly as
 * the app does.
 *
 * The account is left in place so the code can actually be used to complete a
 * reset. Remove it afterwards with cleanup if it is not wanted.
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

const email = (process.argv[2] ?? server.SMTP_GMAIL_ADDRESS ?? '').toLowerCase();
if (email === '') {
  console.error('no email to send to');
  process.exit(1);
}

const admin = createClient(server.SUPABASE_URL, server.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const anon = createClient(
  client.EXPO_PUBLIC_SUPABASE_URL,
  client.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

const { data: existing } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
let account = existing.users.find((u) => u.email?.toLowerCase() === email);

if (account) {
  console.log(`account already exists for ${email}`);
} else {
  // A number from the test-OTP list, so the account is complete and usable.
  const phone = '+254700000002';
  const clash = existing.users.find((u) => u.phone === phone.replace('+', ''));
  if (clash) await admin.auth.admin.deleteUser(clash.id);

  const { data, error } = await admin.auth.admin.createUser({
    email,
    phone,
    password: 'TempReset2026',
    email_confirm: true,
    phone_confirm: true,
    user_metadata: { role: 'FARMER', full_name: 'Reset Test', phone },
  });
  if (error) {
    console.error('could not create the account:', error.message);
    process.exit(1);
  }
  account = data.user;
  console.log(`created an account for ${email} (phone ${phone})`);
}

console.log('\nrequesting a reset code, exactly as the app does...');

const { error } = await anon.auth.resetPasswordForEmail(email);

if (error) {
  console.error('\nFAILED:', error.message);
  console.error('status:', error.status);
  process.exit(1);
}

console.log('\nSupabase accepted the request and handed the email to Gmail.');
console.log(`Check ${email} — subject "Your Bura Livestock reset code".`);
console.log('It should contain six digits, not a link. Check spam if it is not in the inbox.');
