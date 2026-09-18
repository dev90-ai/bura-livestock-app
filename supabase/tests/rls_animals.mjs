/**
 * Security tests for the livestock tables.
 *
 *   node supabase/tests/rls_animals.mjs
 *
 * Every check attempts something FORBIDDEN and passes only when the database
 * refuses. The permission matrix is the product here — "only a vet can verify",
 * "ownership moves by sale, not by assertion" — so the tests that matter are
 * the ones proving those cannot be worked around.
 *
 * Runs against the live project as real signed-in users.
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
const vet = await signIn('+254756789012', 'VetOfficer2026');
const processor = await signIn('+254767890123', 'Processor2026');

const { data: species } = await admin.from('species').select('id, key').eq('key', 'GOAT').single();
const { data: breed } = await admin.from('breeds').select('id').eq('species_id', species.id).limit(1).single();
const { data: ward } = await admin.from('locations').select('id').eq('level', 'WARD').limit(1).single();

console.log('\nregistration\n');

// Clear anything left by an earlier run.
await admin.from('animals').delete().eq('owner_id', farmer.id);

const { data: created, error: registerError } = await farmer.sb.rpc('register_animal', {
  p_species_id: species.id,
  p_breed_id: breed.id,
  p_sex: 'MALE',
  p_estimated_age_months: 24,
  p_weight_kg: 38,
  p_colour_markings: 'White with brown head',
  p_distinguishing_features: 'Notch on left ear',
  p_location_id: ward.id,
});

check('a farmer can register an animal', registerError === null, registerError?.message);
if (registerError) { console.log('\ncannot continue without an animal'); process.exit(1); }

const animal = Array.isArray(created) ? created[0] : created;

check('the database issues the code', /^GOT-\d{6}$/.test(animal.code ?? ''), `got ${animal.code}`);
check('it starts unverified', animal.verification_status === 'UNVERIFIED');
check('it starts REGISTERED', animal.status === 'REGISTERED');
check('the owner is the caller, not a supplied value', animal.owner_id === farmer.id);

{
  const { data: trail } = await admin
    .from('traceability_events')
    .select('event_type')
    .eq('animal_id', animal.id);
  check('registration wrote a traceability event', (trail ?? []).length === 1);
}

{
  const { error } = await trader.sb.rpc('register_animal', {
    p_species_id: species.id, p_breed_id: breed.id, p_sex: 'MALE',
    p_estimated_age_months: 24, p_weight_kg: 38,
    p_colour_markings: 'x', p_distinguishing_features: null, p_location_id: ward.id,
  });
  check('a trader cannot register an animal', error !== null);
}

{
  const { error } = await farmer.sb.from('animals').insert({
    code: 'GOT-999999',
    owner_id: farmer.id,
    species_id: species.id,
    sex: 'MALE',
  });
  check('a client cannot INSERT an animal directly (choosing its code)', error !== null);
}

console.log('\nvisibility\n');

{
  const { data } = await farmer.sb.from('animals').select('id').eq('id', animal.id);
  check('the owner sees their own animal', (data ?? []).length === 1);
}

{
  const { data } = await vet.sb.from('animals').select('id').eq('id', animal.id);
  check('a veterinary officer sees it (this is the bug being fixed)', (data ?? []).length === 1);
}

{
  const { data } = await trader.sb.from('animals').select('id').eq('id', animal.id);
  check('a trader cannot see an unlisted animal', (data ?? []).length === 0);
}

{
  const { data } = await processor.sb.from('animals').select('id').eq('id', animal.id);
  check('a processor cannot see an unlisted animal', (data ?? []).length === 0);
}

console.log('\nverification is the vet\'s alone\n');

{
  const { error } = await farmer.sb
    .from('animals')
    .update({ verification_status: 'VERIFIED' })
    .eq('id', animal.id);
  const { data: after } = await admin
    .from('animals').select('verification_status').eq('id', animal.id).single();
  check(
    'the owner cannot verify their own animal',
    error !== null || after.verification_status !== 'VERIFIED',
  );
}

{
  const { error } = await vet.sb
    .from('animals')
    .update({
      verification_status: 'VERIFIED',
      verified_by: vet.id,
      verified_at: new Date().toISOString(),
      status: 'VERIFIED',
    })
    .eq('id', animal.id);
  check('a veterinary officer CAN verify it', error === null, error?.message);
}

{
  const { error } = await farmer.sb
    .from('animals')
    .update({ code: 'GOT-000001' })
    .eq('id', animal.id);
  const { data: after } = await admin.from('animals').select('code').eq('id', animal.id).single();
  check('nobody can change the ear tag code', error !== null || after.code === animal.code);
}

{
  const { error } = await farmer.sb
    .from('animals')
    .update({ owner_id: trader.id })
    .eq('id', animal.id);
  const { data: after } = await admin.from('animals').select('owner_id').eq('id', animal.id).single();
  check(
    'ownership cannot be reassigned by a client',
    error !== null || after.owner_id === farmer.id,
  );
}

console.log('\nlisting makes it public\n');

{
  await farmer.sb
    .from('animals')
    .update({ status: 'AVAILABLE_FOR_SALE', asking_price: 17500 })
    .eq('id', animal.id);

  const { data } = await trader.sb.from('animals').select('id, code, asking_price').eq('id', animal.id);
  check('a trader can now see the listed animal', (data ?? []).length === 1);
}

console.log('\nhealth records\n');

{
  const { error } = await vet.sb.from('health_records').insert({
    animal_id: animal.id,
    record_type: 'ROUTINE_EXAMINATION',
    officer_id: vet.id,
    result: 'PASS',
    notes: 'Healthy',
  });
  check('a veterinary officer can file a health record', error === null, error?.message);
}

{
  const { error } = await farmer.sb.from('health_records').insert({
    animal_id: animal.id,
    record_type: 'ROUTINE_EXAMINATION',
    officer_id: vet.id,
    result: 'PASS',
    notes: 'Self-certified',
  });
  check('a farmer cannot file one (nor forge an officer)', error !== null);
}

{
  const { data } = await trader.sb.from('health_records').select('id').eq('animal_id', animal.id);
  check('a buyer can read the health history of a listed animal', (data ?? []).length >= 1);
}

console.log('\nthe audit trail cannot be forged\n');

{
  const { error } = await farmer.sb.from('traceability_events').insert({
    animal_id: animal.id,
    event_type: 'OWNERSHIP_TRANSFERRED',
    actor_id: farmer.id,
  });
  check('a client cannot write a traceability event', error !== null);
}

{
  const { error } = await farmer.sb.from('traceability_events').delete().eq('animal_id', animal.id);
  const { data } = await admin.from('traceability_events').select('id').eq('animal_id', animal.id);
  check('a client cannot delete one', error !== null || (data ?? []).length >= 1);
}

await admin.from('animals').delete().eq('id', animal.id);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
