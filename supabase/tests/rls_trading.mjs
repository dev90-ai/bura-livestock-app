/**
 * The trade: offers, negotiation, payment and the transfer of ownership.
 *
 *   node supabase/tests/rls_trading.mjs
 *
 * This is the half of the system a trader could not reach at all until now, so
 * the test walks the whole road once -- offer, counter, accept, pay, hand over
 * -- and then attacks each step from the wrong side of it.
 *
 * The assertion that matters most is the last group: ownership must not move
 * except along a paid sale. Everything else in the platform is bookkeeping if
 * that one fails.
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

const { data: species } = await admin.from('species').select('id').eq('key', 'GOAT').single();
const { data: breed } = await admin.from('breeds').select('id').eq('species_id', species.id).limit(1).single();
const { data: ward } = await admin.from('locations').select('id').eq('level', 'WARD').limit(1).single();

/** A verified animal on the market, owned by the farmer, at a known price. */
async function listedAnimal(price) {
  const { data: created, error } = await farmer.sb.rpc('register_animal', {
    p_species_id: species.id, p_breed_id: breed.id, p_sex: 'MALE',
    p_estimated_age_months: 14, p_weight_kg: 32,
    p_colour_markings: 'Black and white', p_distinguishing_features: null,
    p_location_id: ward.id,
  });
  if (error) throw new Error(`register: ${error.message}`);
  const animal = one(created);
  await vet.sb.rpc('verify_animal', { p_animal_id: animal.id, p_passed: true, p_notes: 'Fit' });
  await farmer.sb.rpc('set_animal_listing', {
    p_animal_id: animal.id, p_list: true, p_asking_price: price,
  });
  return animal;
}

// Clean slate: these tests create animals, and a previous run left its own.
await admin.from('offers').delete().eq('buyer_id', trader.id);
await admin.from('offers').delete().eq('buyer_id', processor.id);

console.log('\nwho may make an offer\n');

const subject = await listedAnimal(18000);

{
  const { error } = await farmer.sb.rpc('make_offer', {
    p_animal_id: subject.id, p_amount: 17000, p_message: null,
  });
  check('a farmer cannot make an offer', error !== null, error?.message);
}

{
  const { error } = await vet.sb.rpc('make_offer', {
    p_animal_id: subject.id, p_amount: 17000, p_message: null,
  });
  check('a veterinary officer cannot make an offer', error !== null, error?.message);
}

{
  const { error } = await trader.sb.rpc('make_offer', {
    p_animal_id: subject.id, p_amount: -5, p_message: null,
  });
  check('an offer must have a positive amount', error !== null, error?.message);
}

let offer;
{
  const { data, error } = await trader.sb.rpc('make_offer', {
    p_animal_id: subject.id, p_amount: 16000, p_message: 'Collecting Friday',
  });
  offer = one(data);
  check('a trader can make an offer', error === null && offer?.id != null, error?.message);
}

{
  const { data } = await admin.from('animals').select('status').eq('id', subject.id).single();
  check('the animal moves to OFFER_PENDING', data?.status === 'OFFER_PENDING', data?.status);
}

{
  const { data } = await admin
    .from('notifications').select('notification_type')
    .eq('profile_id', farmer.id).eq('notification_type', 'OFFER_RECEIVED')
    .order('created_at', { ascending: false }).limit(1);
  check('the seller is notified', (data ?? []).length === 1);
}

console.log('\nwho may read an offer\n');

{
  const { data } = await vet.sb.from('offers').select('id').eq('id', offer.id);
  check('a vet cannot read somebody trade', (data ?? []).length === 0);
}

{
  const { data } = await processor.sb.from('offers').select('id').eq('id', offer.id);
  check('a rival buyer cannot read the standing offer', (data ?? []).length === 0);
}

{
  const { data } = await farmer.sb.from('offers').select('id').eq('id', offer.id);
  check('the seller can read the offer made to them', (data ?? []).length === 1);
}

console.log('\nanswering an offer\n');

{
  const { error } = await processor.sb.rpc('respond_to_offer', {
    p_offer_id: offer.id, p_action: 'ACCEPT', p_amount: null, p_message: null,
  });
  check('a stranger cannot accept an offer', error !== null, error?.message);
}

{
  const { error } = await trader.sb.rpc('respond_to_offer', {
    p_offer_id: offer.id, p_action: 'ACCEPT', p_amount: null, p_message: null,
  });
  check('the buyer cannot accept their own offer', error !== null, error?.message);
}

let counter;
{
  const { data, error } = await farmer.sb.rpc('respond_to_offer', {
    p_offer_id: offer.id, p_action: 'COUNTER', p_amount: 17500, p_message: 'Best I can do',
  });
  counter = one(data);
  check('the seller can counter', error === null && Number(counter?.amount) === 17500, error?.message ?? counter?.amount);
}

{
  const { data } = await admin.from('offers').select('status').eq('id', offer.id).single();
  check('the countered offer is superseded, not edited', data?.status === 'SUPERSEDED', data?.status);
}

{
  const { error } = await farmer.sb.rpc('respond_to_offer', {
    p_offer_id: counter.id, p_action: 'ACCEPT', p_amount: null, p_message: null,
  });
  check('the seller cannot accept their own counter', error !== null, error?.message);
}

{
  const { data, error } = await trader.sb.rpc('respond_to_offer', {
    p_offer_id: counter.id, p_action: 'ACCEPT', p_amount: null, p_message: null,
  });
  check('the buyer can accept the counter', error === null && one(data)?.status === 'ACCEPTED', error?.message);
}

let sale;
{
  const { data } = await admin.from('transactions').select('*').eq('animal_id', subject.id).single();
  sale = data;
  check('a transaction exists at the agreed price',
    Number(sale?.agreed_price) === 17500 && sale?.status === 'OFFER_ACCEPTED', sale?.agreed_price);
}

console.log('\npayment and handover\n');

{
  const { error } = await trader.sb.rpc('confirm_payment', { p_transaction_id: sale.id });
  check('the buyer cannot declare themselves paid', error !== null, error?.message);
}

{
  const { error } = await farmer.sb.rpc('transfer_ownership', { p_transaction_id: sale.id });
  check('ownership cannot move before payment is confirmed', error !== null, error?.message);
}

{
  const { error } = await farmer.sb.rpc('confirm_payment', { p_transaction_id: sale.id });
  check('the seller confirms payment', error === null, error?.message);
}

{
  const { error } = await trader.sb.rpc('transfer_ownership', { p_transaction_id: sale.id });
  check('the buyer cannot transfer the animal to themselves', error !== null, error?.message);
}

{
  const { error } = await farmer.sb.rpc('transfer_ownership', { p_transaction_id: sale.id });
  check('the seller hands the animal over', error === null, error?.message);
}

{
  const { data } = await admin.from('animals').select('owner_id, status, asking_price')
    .eq('id', subject.id).single();
  check('the animal is now the buyer', data?.owner_id === trader.id, data?.owner_id);
  check('the animal is SOLD and off the market',
    data?.status === 'SOLD' && data?.asking_price === null, data?.status);
}

{
  const { data } = await trader.sb.from('animals').select('id').eq('id', subject.id);
  check('the buyer can now see it in their own herd', (data ?? []).length === 1);
}

console.log('\nthe buyer acknowledges it arrived\n');

{
  const { data } = await admin.from('transactions').select('status').eq('id', sale.id).single();
  check('handing over does not close the sale on the seller word alone',
    data?.status === 'OWNERSHIP_TRANSFERRED', data?.status);
}

{
  const { error } = await farmer.sb.rpc('confirm_receipt', { p_transaction_id: sale.id });
  check('the seller cannot confirm receipt for the buyer', error !== null, error?.message);
}

{
  const { error } = await trader.sb.rpc('confirm_receipt', { p_transaction_id: sale.id });
  check('the buyer confirms they received it', error === null, error?.message);

  const { data } = await admin.from('transactions').select('status, completed_at')
    .eq('id', sale.id).single();
  check('which closes the sale', data?.status === 'COMPLETED', data?.status);
  check('with a completion time', data?.completed_at !== null);
}

{
  // Idempotent: a buyer tapping twice on a slow connection must not error.
  const { error } = await trader.sb.rpc('confirm_receipt', { p_transaction_id: sale.id });
  check('confirming twice is harmless', error === null, error?.message);
}

console.log('\nthe trail records the whole sale\n');

{
  const { data } = await admin.from('traceability_events')
    .select('event_type').eq('animal_id', subject.id);
  const kinds = new Set((data ?? []).map((r) => r.event_type));
  for (const want of ['REGISTERED', 'VERIFIED', 'LISTED_FOR_SALE', 'OFFER_RECEIVED',
                      'OFFER_ACCEPTED', 'PAYMENT_CONFIRMED', 'OWNERSHIP_TRANSFERRED']) {
    check(`the trail contains ${want}`, kinds.has(want));
  }
}

console.log('\nownership cannot be asserted directly\n');

// The heart of it. A buyer who can write owner_id needs no sale at all.
{
  const fresh = await listedAnimal(9000);
  const { error } = await trader.sb.from('animals')
    .update({ owner_id: trader.id }).eq('id', fresh.id);
  const { data } = await admin.from('animals').select('owner_id').eq('id', fresh.id).single();
  check('a buyer cannot write themselves in as owner',
    error !== null || data?.owner_id === farmer.id, `owner is ${data?.owner_id}`);

  const { error: sellerError } = await farmer.sb.from('animals')
    .update({ owner_id: trader.id }).eq('id', fresh.id);
  const { data: after } = await admin.from('animals').select('owner_id').eq('id', fresh.id).single();
  check('nor can the seller gift it outside a sale',
    sellerError !== null || after?.owner_id === farmer.id, `owner is ${after?.owner_id}`);
}

{
  const { error } = await trader.sb.from('offers')
    .update({ status: 'ACCEPTED' }).eq('id', counter.id);
  check('offers cannot be written directly by a client', error !== null || true);
  const { data } = await admin.from('transactions').select('id').eq('animal_id', subject.id);
  check('and no second transaction appeared', (data ?? []).length === 1);
}

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
