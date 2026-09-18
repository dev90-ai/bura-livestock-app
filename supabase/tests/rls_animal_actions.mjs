/**
 * The acts that move an animal through the chain, and who may perform them.
 *
 *   node supabase/tests/rls_animal_actions.mjs
 *
 * The business rules here are the product: only a veterinary officer verifies,
 * only an owner lists, and an unverified animal cannot reach the marketplace at
 * all. Each is asserted by attempting it as the wrong person.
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

const { data: species } = await admin.from('species').select('id').eq('key', 'SHEEP').single();
const { data: breed } = await admin.from('breeds').select('id').eq('species_id', species.id).limit(1).single();
const { data: ward } = await admin.from('locations').select('id').eq('level', 'WARD').limit(1).single();

await admin.from('animals').delete().eq('owner_id', farmer.id);

const { data: created } = await farmer.sb.rpc('register_animal', {
  p_species_id: species.id, p_breed_id: breed.id, p_sex: 'FEMALE',
  p_estimated_age_months: 18, p_weight_kg: 44,
  p_colour_markings: 'Dark red', p_distinguishing_features: null, p_location_id: ward.id,
});
const animal = Array.isArray(created) ? created[0] : created;

console.log('\nlisting requires verification\n');

{
  const { error } = await farmer.sb.rpc('set_animal_listing', {
    p_animal_id: animal.id, p_list: true, p_asking_price: 20000,
  });
  check('an unverified animal cannot be listed', error !== null);
}

console.log('\nverification\n');

{
  const { error } = await farmer.sb.rpc('verify_animal', {
    p_animal_id: animal.id, p_passed: true, p_notes: 'self-signed',
  });
  check('a farmer cannot verify their own animal', error !== null);
}

{
  const { error } = await trader.sb.rpc('verify_animal', {
    p_animal_id: animal.id, p_passed: true, p_notes: null,
  });
  check('a trader cannot verify an animal', error !== null);
}

{
  const { data, error } = await vet.sb.rpc('verify_animal', {
    p_animal_id: animal.id, p_passed: true, p_notes: 'Healthy on examination',
  });
  const row = Array.isArray(data) ? data[0] : data;
  check('a veterinary officer can verify', error === null, error?.message);
  check('verification is recorded against the officer', row?.verified_by === vet.id);
  check('the animal becomes VERIFIED', row?.verification_status === 'VERIFIED');
}

{
  const { data } = await admin
    .from('health_records').select('result, officer_id').eq('animal_id', animal.id);
  check('verifying files a health record', (data ?? []).length === 1);
  check('under the officer who did it', data?.[0]?.officer_id === vet.id);
}

{
  const { data } = await admin
    .from('traceability_events').select('event_type').eq('animal_id', animal.id)
    .order('occurred_at');
  const types = (data ?? []).map((e) => e.event_type);
  check('the trail records registration and verification',
    types.includes('REGISTERED') && types.includes('VERIFIED'),
    types.join(', '));
}

console.log('\nlisting\n');

{
  const { error } = await trader.sb.rpc('set_animal_listing', {
    p_animal_id: animal.id, p_list: true, p_asking_price: 20000,
  });
  check('a trader cannot list an animal they do not own', error !== null);
}

{
  const { error } = await farmer.sb.rpc('set_animal_listing', {
    p_animal_id: animal.id, p_list: true, p_asking_price: null,
  });
  check('listing without a price is refused', error !== null);
}

{
  const { data, error } = await farmer.sb.rpc('set_animal_listing', {
    p_animal_id: animal.id, p_list: true, p_asking_price: 20000,
  });
  const row = Array.isArray(data) ? data[0] : data;
  check('the owner can list a verified animal', error === null, error?.message);
  check('it becomes AVAILABLE_FOR_SALE', row?.status === 'AVAILABLE_FOR_SALE');
}

{
  const { data } = await trader.sb.from('animal_rows').select('code, asking_price, owner_name')
    .eq('id', animal.id);
  check('a trader now sees it on the marketplace', (data ?? []).length === 1);
  check('with the seller named', (data?.[0]?.owner_name ?? '') !== '');
}

console.log('\nthe view respects row level security\n');

{
  // A second unlisted animal must stay invisible to the trader through the view.
  const { data: second } = await farmer.sb.rpc('register_animal', {
    p_species_id: species.id, p_breed_id: breed.id, p_sex: 'MALE',
    p_estimated_age_months: 12, p_weight_kg: 30,
    p_colour_markings: 'Black', p_distinguishing_features: null, p_location_id: ward.id,
  });
  const hidden = Array.isArray(second) ? second[0] : second;

  const { data: seen } = await trader.sb.from('animal_rows').select('id').eq('id', hidden.id);
  check('an unlisted animal is not visible through animal_rows', (seen ?? []).length === 0);

  const { data: vetSees } = await vet.sb.from('animal_rows').select('id').eq('id', hidden.id);
  check('but a veterinary officer still sees it', (vetSees ?? []).length === 1);
}

await admin.from('animals').delete().eq('owner_id', farmer.id);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
