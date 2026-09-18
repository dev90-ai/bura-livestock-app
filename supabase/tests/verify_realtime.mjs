/**
 * Does a change actually reach another signed-in device?
 *
 *   node supabase/tests/verify_realtime.mjs
 *
 * Adding a table to a publication is not the same as a subscriber receiving
 * its rows: the publication can be right and the stream still deliver nothing
 * because row level security filtered it away. So this signs in as a vet,
 * subscribes, registers an animal as a farmer, and waits.
 *
 * It also asserts the negative. A trader must NOT receive a farmer's private
 * registration, because the stream honours the same policies as a SELECT. If
 * that assertion ever fails, the live connection has become a data leak.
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
  // Realtime authorises with the caller access token, not the anon key.
  await sb.realtime.setAuth(data.session.access_token);
  return { sb, id: data.user.id };
}

/** Subscribe to `animals` and collect what arrives. */
function watch(sb, label) {
  const seen = [];
  const channel = sb.channel(`watch-${label}-${Date.now()}`).on(
    'postgres_changes',
    { event: '*', schema: 'public', table: 'animals' },
    (payload) => seen.push(payload),
  );

  return new Promise((resolveReady, reject) => {
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') resolveReady({ seen, channel });
      else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        reject(new Error(`${label}: ${status}`));
      }
    });
  });
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const farmer = await signIn('+254712345678', 'Farmer2026');
const vet = await signIn('+254756789012', 'VetOfficer2026');
const trader = await signIn('+254734567890', 'Trader2026');

console.log('\nsubscribing\n');

const vetWatch = await watch(vet.sb, 'vet');
check('a veterinary officer can subscribe', true);

const traderWatch = await watch(trader.sb, 'trader');
check('a trader can subscribe', true);

const { data: species } = await admin.from('species').select('id').eq('key', 'SHEEP').single();
const { data: ward } = await admin.from('locations').select('id').eq('level', 'WARD').limit(1).single();

console.log('\na farmer registers an animal\n');

const { data: created, error } = await farmer.sb.rpc('register_animal', {
  p_species_id: species.id, p_breed_id: null, p_sex: 'FEMALE',
  p_estimated_age_months: 20, p_weight_kg: 41,
  p_colour_markings: 'Realtime check', p_distinguishing_features: null,
  p_location_id: ward.id,
});
if (error) throw new Error(`register: ${error.message}`);
const animal = Array.isArray(created) ? created[0] : created;

// Generous: this is a real websocket over a real network, not a local bus.
await wait(6000);

{
  const hit = vetWatch.seen.find((p) => p.new?.id === animal.id);
  check('the vet received the registration without asking for it', hit !== undefined,
    `${vetWatch.seen.length} events seen`);
}

{
  const hit = traderWatch.seen.find((p) => p.new?.id === animal.id);
  check('the trader did NOT receive it — RLS applies to the stream', hit === undefined,
    hit === undefined ? '' : 'a private registration leaked to a trader');
}

console.log('\nthe vet verifies it, and the farmer sees that\n');

const farmerWatch = await watch(farmer.sb, 'farmer');
await wait(500);

await vet.sb.rpc('verify_animal', { p_animal_id: animal.id, p_passed: true, p_notes: 'Live check' });
await wait(6000);

{
  const hit = farmerWatch.seen.find(
    (p) => p.new?.id === animal.id && p.new?.verification_status === 'VERIFIED',
  );
  check('the farmer saw the verification arrive', hit !== undefined,
    `${farmerWatch.seen.length} events seen`);
}

console.log('\nthe listing reaches the marketplace live\n');

await farmer.sb.rpc('set_animal_listing', {
  p_animal_id: animal.id, p_list: true, p_asking_price: 21000,
});
await wait(6000);

{
  const hit = traderWatch.seen.find(
    (p) => p.new?.id === animal.id && p.new?.status === 'AVAILABLE_FOR_SALE',
  );
  check('the trader saw it come on the market', hit !== undefined,
    `${traderWatch.seen.length} events seen`);
}

// Leave the register as we found it: the client wants an empty app.
await admin.from('traceability_events').delete().eq('animal_id', animal.id);
await admin.from('health_records').delete().eq('animal_id', animal.id);
await admin.from('animals').delete().eq('id', animal.id);

for (const w of [vetWatch, traderWatch, farmerWatch]) {
  await w.channel.unsubscribe();
}

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
