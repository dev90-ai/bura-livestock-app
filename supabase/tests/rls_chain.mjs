/**
 * Livestock moves toward slaughter, never sideways and never back.
 *
 *   node supabase/tests/rls_chain.mjs
 *
 *   farmer -> trader -> processor     the normal route
 *   farmer -> processor               the exception
 *   trader -> trader                  refused
 *   processor -> anyone               refused
 *
 * A trader exists because thirty smallholders in four wards cannot each sell
 * one goat to an abattoir. They buy low across the wards and sell the lot high
 * in one delivery. So a trader must be able to sell on — but only onward, and
 * only once.
 *
 * Two earlier versions of this file asserted the two wrong answers in turn:
 * that any owner could re-list, which made the processor a livestock dealer;
 * and that a farmer sale was final, which left every animal a trader bought
 * unable to reach an abattoir through the app at all.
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

/*
 * A second trader, made for this run and removed at the end.
 *
 * Proving trader-to-trader is refused needs two of them. Reusing the one
 * seeded account would have the owner bidding on their own animal, which is
 * refused for an entirely different reason and would prove nothing.
 */
const SECOND_TRADER_PHONE = '+254799000111';
const SECOND_TRADER_PASSWORD = 'SecondTrader2026';

async function makeSecondTrader() {
  const { data: existing } = await admin.auth.admin.listUsers({ perPage: 200 });
  const already = (existing?.users ?? []).find(
    (u) => u.phone === SECOND_TRADER_PHONE.replace('+', ''),
  );
  if (already !== undefined) await admin.auth.admin.deleteUser(already.id);

  const { data, error } = await admin.auth.admin.createUser({
    phone: SECOND_TRADER_PHONE,
    password: SECOND_TRADER_PASSWORD,
    phone_confirm: true,
    // The trigger reads phone from metadata first. Auth stores the number
    // without its leading +, and profiles.phone requires one.
    user_metadata: {
      role: 'TRADER',
      full_name: 'Second Trader (test)',
      phone: SECOND_TRADER_PHONE,
    },
  });
  if (error !== null) throw new Error(`second trader: ${error.message}`);
  return data.user.id;
}

const secondTraderId = await makeSecondTrader();
const secondTrader = await signIn(SECOND_TRADER_PHONE, SECOND_TRADER_PASSWORD);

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

/** The farmer sells one of their own animals, end to end. */
async function sellToBuyer(buyer, animalId, price) {
  const { error: listError } = await farmer.sb.rpc('set_animal_listing', {
    p_animal_id: animalId, p_list: true, p_asking_price: price,
  });
  if (listError) throw new Error(`list: ${listError.message}`);

  const { data: offer, error: offerError } = await buyer.sb.rpc('make_offer', {
    p_animal_id: animalId, p_amount: price, p_message: null,
  });
  if (offerError) throw new Error(`offer: ${offerError.message}`);

  await farmer.sb.rpc('respond_to_offer', {
    p_offer_id: one(offer).id, p_action: 'ACCEPT', p_amount: null, p_message: null,
  });

  const { data: sale } = await admin.from('transactions')
    .select('id').eq('animal_id', animalId)
    .order('created_at', { ascending: false }).limit(1).single();

  await farmer.sb.rpc('confirm_payment', { p_transaction_id: sale.id });
  await farmer.sb.rpc('transfer_ownership', { p_transaction_id: sale.id });
  // Handover is two-sided: the seller releases, the buyer acknowledges.
  await buyer.sb.rpc('confirm_receipt', { p_transaction_id: sale.id });
  return sale.id;
}

console.log('\nfarmer to trader, the first hop\n');

const toTrader = await register('Terminal sale test');
await vet.sb.rpc('verify_animal', { p_animal_id: toTrader.id, p_passed: true, p_notes: 'Fit' });
await sellToBuyer(trader, toTrader.id, 90000);

{
  const { data } = await admin.from('animals')
    .select('owner_id, status').eq('id', toTrader.id).single();
  check('the trader owns it', data?.owner_id === trader.id);
  check('and it reads SOLD', data?.status === 'SOLD', data?.status);
}

{
  const { error } = await farmer.sb.rpc('set_animal_listing', {
    p_animal_id: toTrader.id, p_list: true, p_asking_price: 1000,
  });
  check('the farmer who sold it cannot list it again', error !== null, error?.message);
}

console.log('\ntrader to processor, the second and last hop\n');

{
  const { error } = await trader.sb.rpc('set_animal_listing', {
    p_animal_id: toTrader.id, p_list: true, p_asking_price: 105000,
  });
  check('the trader offers it on at their own price', error === null, error?.message);

  const { data } = await admin.from('animals')
    .select('status, asking_price').eq('id', toTrader.id).single();
  check('it is back on the marketplace', data?.status === 'AVAILABLE_FOR_SALE', data?.status);
  check('at the higher figure, which is the trader margin',
    Number(data?.asking_price) === 105000, data?.asking_price);
}

{
  const { data } = await admin.from('traceability_events')
    .select('detail').eq('animal_id', toTrader.id)
    .eq('event_type', 'LISTED_FOR_SALE').order('occurred_at', { ascending: false }).limit(1);
  check('the trail marks it as a resale', (data ?? [])[0]?.detail?.resale === true,
    JSON.stringify((data ?? [])[0]?.detail));
}

{
  // The rule that stops an animal circling between dealers.
  const { error } = await secondTrader.sb.rpc('make_offer', {
    p_animal_id: toTrader.id, p_amount: 108000, p_message: null,
  });
  check('another trader cannot buy it',
    (error?.message ?? '').includes('Only a processing facility'), error?.message);
}

{
  const { error } = await processor.sb.rpc('make_offer', {
    p_animal_id: toTrader.id, p_amount: 105000, p_message: null,
  });
  check('but an abattoir can', error === null, error?.message);
}

{
  // Tidy the offer away so the animal is free for the cleanup at the end.
  const { data: live } = await admin.from('offers')
    .select('id').eq('animal_id', toTrader.id).eq('status', 'PENDING').limit(1).maybeSingle();
  if (live) {
    await processor.sb.rpc('withdraw_offer', { p_offer_id: live.id });
  }
}

console.log('\nan abattoir cannot buy off a farm at all\n');

const beast = await register('Processing chain test');
await vet.sb.rpc('verify_animal', { p_animal_id: beast.id, p_passed: true, p_notes: 'Fit' });
await farmer.sb.rpc('set_animal_listing', {
  p_animal_id: beast.id, p_list: true, p_asking_price: 95000,
});

{
  const { error } = await processor.sb.rpc('make_offer', {
    p_animal_id: beast.id, p_amount: 95000, p_message: null,
  });
  check('an abattoir cannot bid on farm stock',
    (error?.message ?? '').includes('through a trader'), error?.message);
}

{
  // The half that actually protects the trader: the farm price is not merely
  // unbiddable, it is unreadable.
  const { data } = await processor.sb.from('animal_rows').select('id').eq('id', beast.id);
  check('nor even see it on the market', (data ?? []).length === 0,
    'the farm listing was visible');
}

console.log('\nso it goes through a trader, who takes a margin\n');

{
  const { data: offer } = await trader.sb.rpc('make_offer', {
    p_animal_id: beast.id, p_amount: 95000, p_message: null,
  });
  await farmer.sb.rpc('respond_to_offer', {
    p_offer_id: one(offer).id, p_action: 'ACCEPT', p_amount: null, p_message: null,
  });
  const { data: sale } = await admin.from('transactions')
    .select('id').eq('animal_id', beast.id)
    .order('created_at', { ascending: false }).limit(1).single();
  await farmer.sb.rpc('confirm_payment', { p_transaction_id: sale.id });
  await farmer.sb.rpc('transfer_ownership', { p_transaction_id: sale.id });
  await trader.sb.rpc('confirm_receipt', { p_transaction_id: sale.id });

  await trader.sb.rpc('set_animal_listing', {
    p_animal_id: beast.id, p_list: true, p_asking_price: 112000,
  });
}

{
  const { data: offer, error } = await processor.sb.rpc('make_offer', {
    p_animal_id: beast.id, p_amount: 112000, p_message: null,
  });
  check('now the abattoir can buy it, at the trader price', error === null, error?.message);

  await trader.sb.rpc('respond_to_offer', {
    p_offer_id: one(offer).id, p_action: 'ACCEPT', p_amount: null, p_message: null,
  });
  const { data: sale } = await admin.from('transactions')
    .select('id').eq('animal_id', beast.id)
    .order('created_at', { ascending: false }).limit(1).single();
  await trader.sb.rpc('confirm_payment', { p_transaction_id: sale.id });
  await trader.sb.rpc('transfer_ownership', { p_transaction_id: sale.id });
  await processor.sb.rpc('confirm_receipt', { p_transaction_id: sale.id });
}

{
  const { data } = await admin.from('animals')
    .select('owner_id, status').eq('id', beast.id).single();
  check('the processor owns it', data?.owner_id === processor.id);
  check('and it reads SOLD', data?.status === 'SOLD', data?.status);
}

{
  const { error } = await processor.sb.rpc('set_animal_listing', {
    p_animal_id: beast.id, p_list: true, p_asking_price: 120000,
  });
  check('a processor cannot sell livestock on',
    (error?.message ?? '').includes('slaughter, not to sell'), error?.message);
}

{
  const { error } = await trader.sb.rpc('make_offer', {
    p_animal_id: beast.id, p_amount: 130000, p_message: null,
  });
  check('and a trader cannot offer on it', error !== null, error?.message);
}

console.log('\nprocessor to meat batch\n');

let record;
{
  const { data, error } = await processor.sb.rpc('receive_animal', {
    p_animal_id: beast.id, p_notes: 'Arrived from the farm',
  });
  record = one(data);
  check('the processor books it in', error === null, error?.message);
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
  check('it changed hands exactly twice — the two hops of the chain',
    transfers === 2, `${transfers} transfers`);

  const { data: sales } = await admin.from('transactions')
    .select('seller_id, buyer_id, agreed_price').eq('animal_id', beast.id).order('created_at');
  check('first farmer to trader',
    sales?.[0]?.seller_id === farmer.id && sales?.[0]?.buyer_id === trader.id);
  check('then trader to processor',
    sales?.[1]?.seller_id === trader.id && sales?.[1]?.buyer_id === processor.id);
  check('and no third hop', (sales ?? []).length === 2, `${(sales ?? []).length} sales`);

  // The whole reason the trader is in the chain.
  check('the trader sold it for more than they paid',
    Number(sales?.[1]?.agreed_price) > Number(sales?.[0]?.agreed_price),
    `${sales?.[0]?.agreed_price} then ${sales?.[1]?.agreed_price}`);

  const { data: followed } = await farmer.sb.from('processing_records')
    .select('id').eq('animal_id', beast.id);
  check('the farmer who raised it can still see where it ended up',
    (followed ?? []).length === 1);
}

console.log('\na flagged animal never reaches the market\n');

{
  const condemned = await register('Listing refusal test');
  await vet.sb.rpc('verify_animal', {
    p_animal_id: condemned.id, p_passed: false, p_notes: 'Suspected disease',
  });
  const { error } = await farmer.sb.rpc('set_animal_listing', {
    p_animal_id: condemned.id, p_list: true, p_asking_price: 5000,
  });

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

await admin.auth.admin.deleteUser(secondTraderId);
console.log('     removed the second trader account');

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
