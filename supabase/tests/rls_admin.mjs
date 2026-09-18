/**
 * Administration: suspending and restoring an account.
 *
 *   node supabase/tests/rls_admin.mjs
 *
 * The scope here is deliberately small, and the test exists mostly to prove
 * that it stays small: an administrator may change somebody account status and
 * may not do it to themselves, and nobody else may do it at all.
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

const admin = createClient(URL, server.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) { passed += 1; console.log(`  PASS  ${name}`); }
  else { failed += 1; console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`); }
}

async function signIn(phone, password) {
  const sb = createClient(URL, ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await sb.auth.signInWithPassword({ phone, password });
  if (error) throw new Error(`${phone}: ${error.message}`);
  return { sb, id: data.user.id };
}

const county = await signIn('+254778901234', 'CountyAdmin2026');
const trader = await signIn('+254734567890', 'Trader2026');
const farmer = await signIn('+254712345678', 'Farmer2026');

console.log('\nwho may change an account status\n');

{
  const { error } = await trader.sb.rpc('set_account_status', {
    p_profile_id: farmer.id, p_status: 'SUSPENDED', p_reason: 'Because I said so',
  });
  check('a trader cannot suspend anyone', error !== null, error?.message);
}

{
  const { error } = await farmer.sb.rpc('set_account_status', {
    p_profile_id: trader.id, p_status: 'SUSPENDED', p_reason: null,
  });
  check('a farmer cannot suspend anyone', error !== null, error?.message);
}

{
  const { error } = await county.sb.rpc('set_account_status', {
    p_profile_id: county.id, p_status: 'SUSPENDED', p_reason: null,
  });
  check('an administrator cannot suspend themselves', error !== null, error?.message);
}

console.log('\nsuspending and restoring\n');

{
  const { error } = await county.sb.rpc('set_account_status', {
    p_profile_id: trader.id, p_status: 'SUSPENDED', p_reason: 'Under review',
  });
  check('the administrator suspends an account', error === null, error?.message);

  const { data } = await admin.from('profiles').select('account_status').eq('id', trader.id).single();
  check('the account reads SUSPENDED', data?.account_status === 'SUSPENDED', data?.account_status);
}

{
  const { data } = await admin.from('notifications')
    .select('notification_type, params')
    .eq('profile_id', trader.id)
    .order('created_at', { ascending: false }).limit(1);
  const latest = (data ?? [])[0];
  check('the person is told, with a reason',
    latest?.params?.status === 'SUSPENDED' && latest?.params?.reason === 'Under review',
    JSON.stringify(latest?.params));
}

{
  const { error } = await county.sb.rpc('set_account_status', {
    p_profile_id: trader.id, p_status: 'ACTIVE', p_reason: 'Cleared',
  });
  check('the administrator restores it', error === null, error?.message);

  const { data } = await admin.from('profiles').select('account_status').eq('id', trader.id).single();
  check('the account reads ACTIVE again', data?.account_status === 'ACTIVE', data?.account_status);
}

console.log('\nthere is no sign-in approval gate\n');

// The county asked for suspension only: a new account works immediately, and
// an administrator intervenes afterwards if there is cause. This asserts the
// absence of the gate, which is easy to reintroduce by accident.
{
  const { data } = await admin.from('profiles')
    .select('verification_status, account_status').eq('id', farmer.id).single();
  check('an ordinary account is ACTIVE without administrative approval',
    data?.account_status === 'ACTIVE', data?.account_status);
}

{
  const { sb } = await signIn('+254734567890', 'Trader2026');
  const { data } = await sb.from('profiles').select('id').eq('id', trader.id);
  check('a restored account can sign in and read its profile', (data ?? []).length === 1);
}

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
