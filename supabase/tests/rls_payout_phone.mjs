/**
 * The payout number: yours to set, nobody else's to see.
 *
 *   node supabase/tests/rls_payout_phone.mjs
 *
 * A payout number is a bank detail. The two things that matter are that it
 * cannot be written onto somebody else's profile, and that it does not appear
 * in whatever other users can read about each other.
 *
 * Reads each account's existing value first and puts it back at the end, so
 * running this does not change anybody's settings.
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

const farmer = await signIn('+254712345678', 'Farmer2026');
const trader = await signIn('+254734567890', 'Trader2026');

/** Whatever these accounts already had, so it can be put back. */
const before = {};
for (const who of [farmer, trader]) {
  const { data } = await admin.from('payout_details').select('phone').eq('profile_id', who.id).maybeSingle();
  before[who.id] = data?.phone ?? null;
}

const read = async (id) => {
  const { data } = await admin
    .from('payout_details').select('phone').eq('profile_id', id).maybeSingle();
  return data?.phone ?? null;
};

console.log('\nsetting your own\n');

{
  const { error } = await farmer.sb.rpc('set_payout_phone', { p_phone: '0712345678' });
  check('a number can be saved', error === null, error?.message);
  check('and is stored normalised', (await read(farmer.id)) === '254712345678',
    await read(farmer.id));
}

{
  // The same number written four ways must land identically, or a payout goes
  // to a number that only looks different.
  for (const spelling of ['+254712345678', '254712345678', '712345678', '0712345678']) {
    await farmer.sb.rpc('set_payout_phone', { p_phone: spelling });
    const stored = await read(farmer.id);
    check(`"${spelling}" normalises the same way`, stored === '254712345678', stored);
  }
}

{
  const { error } = await farmer.sb.rpc('set_payout_phone', { p_phone: 'not a number' });
  check('rubbish is refused', error !== null, error?.message);
  check('and the saved number is left alone', (await read(farmer.id)) === '254712345678');
}

{
  const { error } = await farmer.sb.rpc('set_payout_phone', { p_phone: '' });
  check('an empty value clears it', error === null, error?.message);
  check('leaving nothing stored', (await read(farmer.id)) === null);
}

console.log('\nnobody else can touch it or read it\n');

await farmer.sb.rpc('set_payout_phone', { p_phone: '0722000111' });

{
  // There is no argument for whose profile to write, which is the point: an
  // argument is a thing that can be pointed at somebody else.
  const { error } = await trader.sb
    .from('payout_details')
    .update({ phone: '254733999888' })
    .eq('profile_id', farmer.id);
  const stored = await read(farmer.id);
  check('another user cannot write your payout number',
    error !== null || stored === '254722000111', stored);
}

{
  const { data } = await trader.sb
    .from('payout_details')
    .select('phone')
    .eq('profile_id', farmer.id);
  const leaked = (data ?? []).length > 0;
  check('nor read it', !leaked, JSON.stringify(data));
}

{
  const { data, error } = await trader.sb.from('public_profiles').select('*').limit(1);
  const columns = data === null || data.length === 0 ? [] : Object.keys(data[0]);
  check('it is not in what users see of each other',
    error !== null || !columns.includes('payout_phone'), columns.join(', '));
}

{
  // The invariant the base table documents: nothing sensitive lives on it.
  const { data } = await trader.sb.from('profiles').select('*').eq('id', farmer.id).single();
  check('and not on the profile row every user can read',
    !Object.keys(data ?? {}).includes('payout_phone'), Object.keys(data ?? {}).join(', '));
}

{
  const { data } = await farmer.sb
    .from('payout_details')
    .select('phone')
    .eq('profile_id', farmer.id)
    .maybeSingle();
  check('but you can read your own', data?.phone === '254722000111', data?.phone);
}

console.log('\nputting back what was there\n');

for (const who of [farmer, trader]) {
  if (before[who.id] === null) {
    await admin.from('payout_details').delete().eq('profile_id', who.id);
  } else {
    await admin.from('payout_details')
      .upsert({ profile_id: who.id, phone: before[who.id] });
  }
}
console.log('     restored');

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
