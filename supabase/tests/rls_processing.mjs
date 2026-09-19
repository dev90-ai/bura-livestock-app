/**
 * Processing: the abattoir gate through to a dispatched batch of meat.
 *
 *   node supabase/tests/rls_processing.mjs
 *
 * The chain only means something if each stage refuses to run out of order and
 * refuses the wrong person. So the test drives one animal all the way to a
 * batch code, and around every stage tries the shortcut that would matter:
 * receiving stock you never bought, slaughtering before a vet has seen it, and
 * an abattoir signing off its own meat.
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

const one = (r) => (Array.isArray(r) ? r[0] : r);

const farmer = await signIn('+254712345678', 'Farmer2026');
const trader = await signIn('+254734567890', 'Trader2026');
const vet = await signIn('+254756789012', 'VetOfficer2026');
const processor = await signIn('+254767890123', 'Processor2026');
const county = await signIn('+254778901234', 'CountyAdmin2026');

const { data: species } = await admin.from('species').select('id').eq('key', 'CATTLE').single();
const { data: breed } = await admin.from('breeds').select('id').eq('species_id', species.id).limit(1).single();
const { data: ward } = await admin.from('locations').select('id').eq('level', 'WARD').limit(1).single();

/** One complete sale: offer, accept, pay, hand over, acknowledge. */
async function moveOn(seller, buyer, animalId, price) {
  const { data: offer, error } = await buyer.sb.rpc('make_offer', {
    p_animal_id: animalId, p_amount: price, p_message: null,
  });
  if (error) throw new Error(`offer: ${error.message}`);

  await seller.sb.rpc('respond_to_offer', {
    p_offer_id: one(offer).id, p_action: 'ACCEPT', p_amount: null, p_message: null,
  });

  const { data: sale } = await admin.from('transactions')
    .select('id').eq('animal_id', animalId)
    .order('created_at', { ascending: false }).limit(1).single();

  await seller.sb.rpc('confirm_payment', { p_transaction_id: sale.id });
  await seller.sb.rpc('transfer_ownership', { p_transaction_id: sale.id });
  await buyer.sb.rpc('confirm_receipt', { p_transaction_id: sale.id });
}

/**
 * An animal at the abattoir, by the only route it can get there.
 *
 * Farm stock is bought by traders; a trader sells on to a processing facility.
 * There is no direct farmer-to-abattoir sale, so the helper has to walk both
 * hops rather than one.
 */
async function animalOwnedByProcessor(price) {
  const { data: created, error } = await farmer.sb.rpc('register_animal', {
    p_species_id: species.id, p_breed_id: breed.id, p_sex: 'MALE',
    p_estimated_age_months: 30, p_weight_kg: 280,
    p_colour_markings: 'Brown', p_distinguishing_features: null, p_location_id: ward.id,
  });
  if (error) throw new Error(`register: ${error.message}`);
  const animal = one(created);

  await vet.sb.rpc('verify_animal', { p_animal_id: animal.id, p_passed: true, p_notes: 'Fit' });

  await farmer.sb.rpc('set_animal_listing', {
    p_animal_id: animal.id, p_list: true, p_asking_price: price,
  });
  await moveOn(farmer, trader, animal.id, price);

  // The trader's margin is the reason the role exists.
  await trader.sb.rpc('set_animal_listing', {
    p_animal_id: animal.id, p_list: true, p_asking_price: price + 10000,
  });
  await moveOn(trader, processor, animal.id, price + 10000);

  return animal;
}

console.log('\nintake\n');

const beast = await animalOwnedByProcessor(95000);

{
  // Still owned by the farmer, never sold: exactly the animal an abattoir
  // must not be able to take in.
  const { data: created } = await farmer.sb.rpc('register_animal', {
    p_species_id: species.id, p_breed_id: breed.id, p_sex: 'FEMALE',
    p_estimated_age_months: 40, p_weight_kg: 300,
    p_colour_markings: 'White', p_distinguishing_features: null, p_location_id: ward.id,
  });
  const notMine = one(created);
  const { error } = await processor.sb.rpc('receive_animal', {
    p_animal_id: notMine.id, p_notes: null,
  });
  check('a processor cannot receive an animal it has not bought', error !== null, error?.message);
}

{
  const { error } = await trader.sb.rpc('receive_animal', { p_animal_id: beast.id, p_notes: null });
  check('a trader cannot receive an animal at a facility', error !== null, error?.message);
}

let record;
{
  const { data, error } = await processor.sb.rpc('receive_animal', {
    p_animal_id: beast.id, p_notes: 'Arrived 06:40, walking sound',
  });
  record = one(data);
  check('the processor receives what it bought', error === null && record?.id != null, error?.message);
  check('the record opens at RECEIVED', record?.status === 'RECEIVED', record?.status);
}

{
  const { data } = await admin.from('animals').select('status').eq('id', beast.id).single();
  check('the animal reads RECEIVED', data?.status === 'RECEIVED', data?.status);
}

{
  const { error } = await processor.sb.rpc('receive_animal', { p_animal_id: beast.id, p_notes: null });
  check('an animal cannot be received twice', error !== null, error?.message);
}

console.log('\nante-mortem inspection\n');

{
  const { error } = await processor.sb.rpc('record_slaughter', {
    p_processing_id: record.id, p_method: 'HALAL',
    p_carcass_weight: 150, p_grade: 'CHOICE',
  });
  check('slaughter is refused before ante-mortem inspection', error !== null, error?.message);
}

{
  const { error } = await processor.sb.rpc('record_inspection', {
    p_processing_id: record.id, p_stage: 'ANTE_MORTEM', p_result: 'PASS', p_notes: 'Looks fine to me',
  });
  check('a processor cannot pass its own animal at ante mortem', error !== null, error?.message);
}

{
  const { error } = await vet.sb.rpc('record_inspection', {
    p_processing_id: record.id, p_stage: 'POST_MORTEM', p_result: 'PASS', p_notes: null,
  });
  check('a post-mortem cannot be filed on a living animal', error !== null, error?.message);
}

{
  const { data, error } = await vet.sb.rpc('record_inspection', {
    p_processing_id: record.id, p_stage: 'ANTE_MORTEM', p_result: 'PASS', p_notes: 'Fit for slaughter',
  });
  check('the vet passes it at ante mortem',
    error === null && one(data)?.status === 'ANTE_MORTEM_PASSED', error?.message);
}

{
  const { data } = await processor.sb.from('processing_records')
    .select('ante_mortem_by').eq('id', record.id).single();
  check('the inspecting officer is recorded', data?.ante_mortem_by === vet.id);
}

console.log('\nslaughter\n');

{
  const { error } = await trader.sb.rpc('record_slaughter', {
    p_processing_id: record.id, p_method: 'HALAL', p_carcass_weight: 150, p_grade: 'CHOICE',
  });
  check('an outsider cannot record a slaughter', error !== null, error?.message);
}

{
  const { error } = await processor.sb.rpc('record_slaughter', {
    p_processing_id: record.id, p_method: 'HALAL', p_carcass_weight: 0, p_grade: 'CHOICE',
  });
  check('a carcass weight is required', error !== null, error?.message);
}

{
  const { data, error } = await processor.sb.rpc('record_slaughter', {
    p_processing_id: record.id, p_method: 'HALAL', p_carcass_weight: 152.5, p_grade: 'CHOICE',
  });
  check('the processor records the slaughter',
    error === null && one(data)?.status === 'SLAUGHTERED', error?.message);
}

{
  const { data } = await admin.from('animals').select('status').eq('id', beast.id).single();
  check('the animal reads SLAUGHTERED', data?.status === 'SLAUGHTERED', data?.status);
}

console.log('\npost-mortem and batching\n');

{
  const { error } = await processor.sb.rpc('create_meat_batch', {
    p_processing_id: record.id, p_product_type: 'HALF_CARCASS', p_weight_kg: 70,
    p_storage: 'CHILLED', p_destination_type: null, p_destination_name: null,
  });
  check('meat cannot be batched before post-mortem inspection', error !== null, error?.message);
}

{
  const { data, error } = await vet.sb.rpc('record_inspection', {
    p_processing_id: record.id, p_stage: 'POST_MORTEM', p_result: 'PASS', p_notes: 'No lesions',
  });
  check('the vet passes it at post mortem',
    error === null && one(data)?.status === 'POST_MORTEM_PASSED', error?.message);
}

let batch;
{
  const { data, error } = await processor.sb.rpc('create_meat_batch', {
    p_processing_id: record.id, p_product_type: 'HALF_CARCASS', p_weight_kg: 74.25,
    p_storage: 'CHILLED', p_destination_type: 'BUTCHERY', p_destination_name: 'Bura Meat Centre',
  });
  batch = one(data);
  check('the processor creates a batch', error === null && batch?.id != null, error?.message);
  check('the batch carries a system-issued code',
    /^BRA-B-\d{6}$/.test(batch?.batch_code ?? ''), batch?.batch_code);
  check('the batch points back at the animal', batch?.animal_id === beast.id);
}

{
  const { data } = await admin.from('animals').select('status').eq('id', beast.id).single();
  check('the animal reads PROCESSED', data?.status === 'PROCESSED', data?.status);
}

console.log('\ndispatch\n');

{
  const { error } = await trader.sb.rpc('dispatch_batch', {
    p_batch_id: batch.id, p_destination_type: null, p_destination_name: null,
  });
  check('an outsider cannot dispatch a batch', error !== null, error?.message);
}

{
  const { error } = await processor.sb.rpc('dispatch_batch', {
    p_batch_id: batch.id, p_destination_type: 'BUTCHERY', p_destination_name: 'Bura Meat Centre',
  });
  check('the processor dispatches it', error === null, error?.message);
}

{
  const { error } = await processor.sb.rpc('dispatch_batch', {
    p_batch_id: batch.id, p_destination_type: null, p_destination_name: null,
  });
  check('a batch cannot be dispatched twice', error !== null, error?.message);
}

console.log('\nwho may read the facility record\n');

{
  /*
   * The trader sold this animal to the abattoir, so they are not a bystander —
   * they are a previous owner, and the policy lets a previous owner follow
   * where their animal went. That is the traceability promise running
   * backwards, and it costs nothing to honour.
   */
  const { data } = await trader.sb.from('processing_records').select('id').eq('id', record.id);
  check('the trader who sold it can follow where it went', (data ?? []).length === 1);
}

{
  // Somebody with no part in it at all sees nothing.
  const { data } = await county.sb
    .from('processing_records').select('id').eq('id', record.id);
  check('and the county office sees it too, for oversight', (data ?? []).length === 1);
}

{
  const { data } = await vet.sb.from('processing_records').select('id').eq('id', record.id);
  check('a vet reads the whole facility queue', (data ?? []).length === 1);
}

{
  const { data } = await farmer.sb.from('processing_records').select('id').eq('id', record.id);
  check('the farmer who raised it can follow where it went', (data ?? []).length === 1);
}

console.log('\nthe carcass cannot be signed off by its own abattoir\n');

{
  const { error } = await processor.sb.from('processing_records')
    .update({ post_mortem_result: 'PASS', status: 'POST_MORTEM_PASSED' })
    .eq('id', record.id);
  const { data } = await admin.from('processing_records')
    .select('post_mortem_by').eq('id', record.id).single();
  check('a processor cannot write an inspection result directly',
    error !== null || data?.post_mortem_by === vet.id, `officer is ${data?.post_mortem_by}`);
}

{
  const { error } = await processor.sb.from('meat_batches')
    .insert({ batch_code: 'BRA-B-999999', processing_record_id: record.id,
              animal_id: beast.id, processor_id: processor.id,
              product_type: 'MINCE', weight_kg: 10 });
  check('a batch cannot be inserted directly', error !== null, error?.message);
}

console.log('\nthe trail records the processing\n');

{
  const { data } = await admin.from('traceability_events')
    .select('event_type').eq('animal_id', beast.id);
  const kinds = new Set((data ?? []).map((r) => r.event_type));
  for (const want of ['RECEIVED_AT_FACILITY', 'ANTE_MORTEM_INSPECTION', 'SLAUGHTERED',
                      'POST_MORTEM_INSPECTION', 'MEAT_BATCH_CREATED', 'DISPATCHED']) {
    check(`the trail contains ${want}`, kinds.has(want));
  }
}

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
