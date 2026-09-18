/**
 * The whole chain: farmer -> trader -> processor -> meat batch.
 *
 *   node supabase/tests/rls_resale.mjs
 *
 * Every other test covers one link. This one walks the length of it, because
 * the break that mattered was between two links that each worked: a trader
 * could buy, and a processor could receive, but nothing let the animal get
 * from one to the other.
 *
 * The assertion at the end is the product: a batch of meat, and the farmer who
 * raised the animal it came from.
 *
 * Creates its own animals and removes them again. It touches nothing else.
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

const { data: species } = await admin.from('species').select('id').eq('key', 'CATTLE').single();
const { data: ward } = await admin.from('locations').select('id').eq('level', 'WARD').limit(1).single();

/** Every animal this run creates, so cleanup can be exact. */
const created = [];

async function register(marking) {
  const { data, error } = await farmer.sb.rpc('register_animal', {
    p_species_id: species.id, p_breed_id: null, p_sex: 'MALE',
    p_estimated_age_months: 28, p_weight_kg: 260,
    p_colour_markings: marking, p_distinguishing_features: null,
    p_location_id: ward.id,
  });
  if (error) throw new Error(`register: ${error.message}`);
  const animal = one(data);
  created.push(animal.id);
  return animal;
}

/** Move an animal from its current owner to a buyer, end to end. */
async function sell(seller, buyer, animalId, price) {
  await seller.sb.rpc('set_animal_listing', {
    p_animal_id: animalId, p_list: true, p_asking_price: price,
  });
  const { data: offer, error: offerError } = await buyer.sb.rpc('make_offer', {
    p_animal_id: animalId, p_amount: price, p_message: null,
  });
  if (offerError) throw new Error(`offer: ${offerError.message}`);

  await seller.sb.rpc('respond_to_offer', {
    p_offer_id: one(offer).id, p_action: 'ACCEPT', p_amount: null, p_message: null,
  });

  const { data: sale } = await admin.from('transactions')
    .select('id').eq('animal_id', animalId)
    .order('created_at', { ascending: false }).limit(1).single();

  await seller.sb.rpc('confirm_payment', { p_transaction_id: sale.id });
  await seller.sb.rpc('transfer_ownership', { p_transaction_id: sale.id });
  // Handover is two-sided now: the seller releases, the buyer acknowledges.
  // Until the buyer confirms, the sale is still live and the animal cannot be
  // listed again — which is the point of the second step.
  await buyer.sb.rpc('confirm_receipt', { p_transaction_id: sale.id });
  return sale.id;
}

console.log('\nfarmer to trader\n');

const beast = await register('Resale chain test');
await vet.sb.rpc('verify_animal', { p_animal_id: beast.id, p_passed: true, p_notes: 'Fit' });
await sell(farmer, trader, beast.id, 90000);

{
  const { data } = await admin.from('animals').select('owner_id, status').eq('id', beast.id).single();
  check('the trader owns it', data?.owner_id === trader.id);
  check('and it reads SOLD', data?.status === 'SOLD', data?.status);
}

console.log('\nthe trader sells it on — the link that was missing\n');

{
  const { error } = await trader.sb.rpc('set_animal_listing', {
    p_animal_id: beast.id, p_list: true, p_asking_price: 105000,
  });
  check('a trader can re-list stock they bought', error === null, error?.message);
}

{
  const { data } = await admin.from('animals')
    .select('status, asking_price').eq('id', beast.id).single();
  check('it is back on the marketplace', data?.status === 'AVAILABLE_FOR_SALE', data?.status);
  check('at the trader own price', Number(data?.asking_price) === 105000, data?.asking_price);
}

{
  const { data } = await admin.from('traceability_events')
    .select('detail').eq('animal_id', beast.id)
    .eq('event_type', 'LISTED_FOR_SALE').order('occurred_at', { ascending: false }).limit(1);
  check('the trail marks it as a resale', (data ?? [])[0]?.detail?.resale === true,
    JSON.stringify((data ?? [])[0]?.detail));
}

{
  const { error } = await farmer.sb.rpc('set_animal_listing', {
    p_animal_id: beast.id, p_list: true, p_asking_price: 1000,
  });
  check('the previous owner can no longer list it', error !== null, error?.message);
}

console.log('\ntrader to processor\n');

// Already listed by the trader above, so sell() re-lists at the same price.
await sell(trader, processor, beast.id, 105000);

{
  const { data } = await admin.from('animals').select('owner_id, status').eq('id', beast.id).single();
  check('the processor owns it', data?.owner_id === processor.id);
  check('and it reads SOLD again', data?.status === 'SOLD', data?.status);
}

console.log('\nprocessor to meat batch\n');

let record;
{
  const { data, error } = await processor.sb.rpc('receive_animal', {
    p_animal_id: beast.id, p_notes: 'Arrived from trader',
  });
  record = one(data);
  check('the processor books it in', error === null, error?.message);
}

{
  const { error } = await processor.sb.rpc('set_animal_listing', {
    p_animal_id: beast.id, p_list: true, p_asking_price: 120000,
  });
  check('an animal at a facility cannot be put back on the market',
    (error?.message ?? '').includes('processing facility'), error?.message);
}

await vet.sb.rpc('record_inspection', {
  p_processing_id: record.id, p_stage: 'ANTE_MORTEM', p_result: 'PASS', p_notes: 'Fit',
});
await processor.sb.rpc('record_slaughter', {
  p_processing_id: record.id, p_method: 'HALAL', p_carcass_weight: 148, p_grade: 'CHOICE',
});
await vet.sb.rpc('record_inspection', {
  p_processing_id: record.id, p_stage: 'POST_MORTEM', p_result: 'PASS', p_notes: 'No findings',
});

let batch;
{
  const { data, error } = await processor.sb.rpc('create_meat_batch', {
    p_processing_id: record.id, p_product_type: 'HALF_CARCASS', p_weight_kg: 72,
    p_storage: 'CHILLED', p_destination_type: 'BUTCHERY', p_destination_name: 'Bura Meat Centre',
  });
  batch = one(data);
  check('a batch comes out the other end', error === null && batch?.id != null, error?.message);
  check('with a system-issued code', /^BRA-B-\d{6}$/.test(batch?.batch_code ?? ''),
    batch?.batch_code);
}

console.log('\nthe batch traces back to the farmer who raised it\n');

{
  check('the batch points at the original animal', batch?.animal_id === beast.id);

  const { data: trail } = await admin.from('traceability_events')
    .select('event_type').eq('animal_id', beast.id).order('occurred_at');
  const kinds = (trail ?? []).map((r) => r.event_type);

  for (const want of ['REGISTERED', 'VERIFIED', 'LISTED_FOR_SALE', 'OFFER_ACCEPTED',
                      'PAYMENT_CONFIRMED', 'OWNERSHIP_TRANSFERRED', 'RECEIVED_AT_FACILITY',
                      'ANTE_MORTEM_INSPECTION', 'SLAUGHTERED', 'POST_MORTEM_INSPECTION',
                      'MEAT_BATCH_CREATED']) {
    check(`the trail contains ${want}`, kinds.includes(want));
  }

  const transfers = kinds.filter((k) => k === 'OWNERSHIP_TRANSFERRED').length;
  check('it records both changes of hands', transfers === 2, `${transfers} transfers`);

  const { data: sales } = await admin.from('transactions')
    .select('seller_id, buyer_id').eq('animal_id', beast.id).order('created_at');
  check('farmer sold to trader',
    sales?.[0]?.seller_id === farmer.id && sales?.[0]?.buyer_id === trader.id);
  check('trader sold to processor',
    sales?.[1]?.seller_id === trader.id && sales?.[1]?.buyer_id === processor.id);

  const { data: followed } = await farmer.sb.from('processing_records')
    .select('id').eq('animal_id', beast.id);
  check('the farmer who raised it can still see where it ended up',
    (followed ?? []).length === 1);
}

console.log('\na flagged animal never reaches the market\n');

{
  const condemned = await register('Resale refusal test');
  await vet.sb.rpc('verify_animal', {
    p_animal_id: condemned.id, p_passed: false, p_notes: 'Suspected disease',
  });
  const { error } = await farmer.sb.rpc('set_animal_listing', {
    p_animal_id: condemned.id, p_list: true, p_asking_price: 5000,
  });

  /*
   * Either refusal is correct here, and which one fires is worth knowing.
   *
   * verify_animal with a failed result sets BOTH verification_status to
   * REJECTED and status to FLAGGED, so the verification guard is reached
   * first and answers "must be verified by a veterinary officer". The FLAGGED
   * branch is reached by the other route into that status -- a failed
   * ante-mortem inspection at an abattoir, which leaves the original farm
   * verification intact.
   *
   * What matters is that neither can be listed.
   */
  const message = (error?.message ?? '').toLowerCase();
  check('a flagged animal cannot be listed',
    error !== null && (message.includes('flagged') || message.includes('verified')),
    error?.message);

  const { data } = await admin.from('animals')
    .select('status').eq('id', condemned.id).single();
  check('and it stays out of the marketplace', data?.status === 'FLAGGED', data?.status);
}

console.log('\nclearing up what this test created\n');

for (const id of created) {
  const { data: txs } = await admin.from('transactions').select('id').eq('animal_id', id);
  for (const t of txs ?? []) await admin.from('payments').delete().eq('transaction_id', t.id);
  await admin.from('meat_batches').delete().eq('animal_id', id);
  await admin.from('processing_records').delete().eq('animal_id', id);
  await admin.from('transactions').delete().eq('animal_id', id);
  await admin.from('offers').delete().eq('animal_id', id);
  await admin.from('traceability_events').delete().eq('animal_id', id);
  await admin.from('health_records').delete().eq('animal_id', id);
  await admin.from('animals').delete().eq('id', id);
}
console.log(`     removed ${created.length} animals created by this run`);

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
