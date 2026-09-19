/**
 * Haggling: many rounds, both directions, until somebody agrees.
 *
 *   node supabase/tests/rls_negotiation.mjs
 *
 * A trader says 45,000. The farmer says 50,000. The trader says 47,000. That
 * third move used to fail: the counter was always recorded as though the
 * seller had written it, so the system asked the buyer to answer their own
 * offer and refused the seller outright.
 *
 * This walks five rounds alternating sides, asserts that each side is asked to
 * answer only when it is their turn, and asserts that the agreed price is the
 * last figure on the table rather than the first.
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
const processor = await signIn('+254767890123', 'Processor2026');
const vet = await signIn('+254756789012', 'VetOfficer2026');

const { data: species } = await admin.from('species').select('id').eq('key', 'GOAT').single();
const { data: ward } = await admin.from('locations').select('id').eq('level', 'WARD').limit(1).single();

async function listedAnimal(price) {
  const { data, error } = await farmer.sb.rpc('register_animal', {
    p_species_id: species.id, p_breed_id: null, p_sex: 'MALE',
    p_estimated_age_months: 15, p_weight_kg: 33,
    p_colour_markings: 'Negotiation test', p_distinguishing_features: null,
    p_location_id: ward.id,
  });
  if (error) throw new Error(`register: ${error.message}`);
  const animal = one(data);
  await vet.sb.rpc('verify_animal', { p_animal_id: animal.id, p_passed: true, p_notes: null });
  await farmer.sb.rpc('set_animal_listing', {
    p_animal_id: animal.id, p_list: true, p_asking_price: price,
  });
  return animal;
}

async function cleanUp(animalId) {
  await admin.from('transactions').delete().eq('animal_id', animalId);
  await admin.from('offers').delete().eq('animal_id', animalId);
  await admin.from('traceability_events').delete().eq('animal_id', animalId);
  await admin.from('health_records').delete().eq('animal_id', animalId);
  await admin.from('animals').delete().eq('id', animalId);
}

console.log('\nfive rounds of haggling\n');

const animal = await listedAnimal(50000);

// Round 1: the buyer opens below the asking price.
const { data: r1 } = await trader.sb.rpc('make_offer', {
  p_animal_id: animal.id, p_amount: 45000, p_message: 'Collecting Friday',
});
check('round 1 — the trader offers 45,000', one(r1)?.status === 'PENDING', one(r1)?.status);

// Round 2: the seller holds out.
const { data: r2, error: e2 } = await farmer.sb.rpc('respond_to_offer', {
  p_offer_id: one(r1).id, p_action: 'COUNTER', p_amount: 50000, p_message: 'Worth 50',
});
check('round 2 — the farmer counters 50,000',
  e2 === null && one(r2)?.status === 'COUNTERED', e2?.message ?? one(r2)?.status);

// Round 3: the one that used to be impossible.
const { data: r3, error: e3 } = await trader.sb.rpc('respond_to_offer', {
  p_offer_id: one(r2).id, p_action: 'COUNTER', p_amount: 47000, p_message: 'Meet me halfway',
});
check('round 3 — the trader counters back 47,000', e3 === null, e3?.message);
check('round 3 is recorded as the buyer speaking, so the seller answers next',
  one(r3)?.status === 'PENDING', one(r3)?.status);

{
  // The buyer just spoke; they must not be able to answer themselves.
  const { error } = await trader.sb.rpc('respond_to_offer', {
    p_offer_id: one(r3).id, p_action: 'ACCEPT', p_amount: null, p_message: null,
  });
  check('the trader cannot answer their own counter', error !== null, error?.message);
}

// Round 4: back to the seller.
const { data: r4, error: e4 } = await farmer.sb.rpc('respond_to_offer', {
  p_offer_id: one(r3).id, p_action: 'COUNTER', p_amount: 48500, p_message: 'Final',
});
check('round 4 — the farmer counters 48,500', e4 === null, e4?.message);
check('round 4 is recorded as the seller speaking', one(r4)?.status === 'COUNTERED', one(r4)?.status);

// Round 5: agreement.
{
  const { error } = await trader.sb.rpc('respond_to_offer', {
    p_offer_id: one(r4).id, p_action: 'ACCEPT', p_amount: null, p_message: null,
  });
  check('round 5 — the trader accepts', error === null, error?.message);
}

{
  const { data } = await admin
    .from('transactions').select('agreed_price').eq('animal_id', animal.id).single();
  check('the sale is at the last figure agreed, not the first offered',
    Number(data?.agreed_price) === 48500, data?.agreed_price);
}

console.log('\nthe thread reads back in order\n');

{
  const { data } = await admin
    .from('negotiation_rows')
    .select('round, amount, author_side, status')
    .eq('animal_id', animal.id)
    .order('round');

  const thread = data ?? [];
  // Four rows, not five: accepting does not write a new offer, it marks the
  // standing one ACCEPTED. The fifth round is that acceptance.
  check('every figure named is kept', thread.length === 4, `${thread.length} rows`);
  check('the sides alternate',
    thread.map((r) => r.author_side).join(',') === 'BUYER,SELLER,BUYER,SELLER',
    thread.map((r) => r.author_side).join(','));
  check('the amounts are the ones offered',
    thread.map((r) => Number(r.amount)).join(',') === '45000,50000,47000,48500',
    thread.map((r) => Number(r.amount)).join(','));
  check('the earlier rounds are superseded, not deleted',
    thread.slice(0, 3).every((r) => r.status === 'SUPERSEDED') && thread[3].status === 'ACCEPTED',
    thread.map((r) => r.status).join(','));

  for (const row of thread) {
    console.log(`     round ${row.round}  ${String(row.author_side).padEnd(6)} ` +
                `${String(Number(row.amount)).padStart(7)}  ${row.status}`);
  }
}

await cleanUp(animal.id);

console.log('\nan abattoir haggles on the same terms, one hop later\n');

/*
 * A processing facility does not buy from farms — farm stock is bought by
 * traders — so it can only haggle over an animal a trader already holds. The
 * setup is longer for that reason: the animal has to reach the trader first.
 */
const second = await listedAnimal(90000);

{
  const { error } = await processor.sb.rpc('make_offer', {
    p_animal_id: second.id, p_amount: 80000, p_message: null,
  });
  check('an abattoir cannot open a negotiation with a farmer',
    (error?.message ?? '').includes('through a trader'), error?.message);
}

// The trader buys it at 85,000 and offers it on.
{
  const { data: bought } = await trader.sb.rpc('make_offer', {
    p_animal_id: second.id, p_amount: 85000, p_message: null,
  });
  await farmer.sb.rpc('respond_to_offer', {
    p_offer_id: one(bought).id, p_action: 'ACCEPT', p_amount: null, p_message: null,
  });
  const { data: sale } = await admin.from('transactions')
    .select('id').eq('animal_id', second.id)
    .order('created_at', { ascending: false }).limit(1).single();
  await farmer.sb.rpc('confirm_payment', { p_transaction_id: sale.id });
  await farmer.sb.rpc('transfer_ownership', { p_transaction_id: sale.id });
  await trader.sb.rpc('confirm_receipt', { p_transaction_id: sale.id });

  await trader.sb.rpc('set_animal_listing', {
    p_animal_id: second.id, p_list: true, p_asking_price: 100000,
  });
}

{
  const { data: p1, error } = await processor.sb.rpc('make_offer', {
    p_animal_id: second.id, p_amount: 95000, p_message: null,
  });
  check('but can open one with the trader who holds it', error === null, error?.message);

  const { data: p2 } = await trader.sb.rpc('respond_to_offer', {
    p_offer_id: one(p1).id, p_action: 'COUNTER', p_amount: 99000, p_message: null,
  });

  const { data: p3, error: pe3 } = await processor.sb.rpc('respond_to_offer', {
    p_offer_id: one(p2).id, p_action: 'COUNTER', p_amount: 97000, p_message: null,
  });
  check('an abattoir can counter back', pe3 === null && one(p3)?.status === 'PENDING',
    pe3?.message ?? one(p3)?.status);

  const { error: pe4 } = await trader.sb.rpc('respond_to_offer', {
    p_offer_id: one(p3).id, p_action: 'ACCEPT', p_amount: null, p_message: null,
  });
  check('and the trader settles at a figure above what they paid', pe4 === null, pe4?.message);

  const { data: sales } = await admin.from('transactions')
    .select('agreed_price').eq('animal_id', second.id).order('created_at');
  check('the margin is real: bought at 85,000, sold at 97,000',
    Number(sales?.[0]?.agreed_price) === 85000 && Number(sales?.[1]?.agreed_price) === 97000,
    (sales ?? []).map((s) => s.agreed_price).join(' then '));
}

await cleanUp(second.id);

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
