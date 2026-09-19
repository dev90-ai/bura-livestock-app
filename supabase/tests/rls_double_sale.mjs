/**
 * An animal cannot be sold twice.
 *
 *   node supabase/tests/rls_double_sale.mjs
 *
 * This is the bug as it actually happened. A trader's offer was accepted at
 * 19:56. At 20:12 a second buyer made a fresh offer on the same animal, because
 * nothing stopped them. The seller tapped Accept and was shown:
 *
 *   duplicate key value violates unique constraint
 *   "transactions_one_live_per_animal"
 *
 * The index was right. Everything in front of it was wrong: the second buyer
 * wasted their time, the seller got a constraint name, and the marketplace
 * never said the animal was spoken for.
 *
 * Creates its own animal and removes it again. It touches nothing else.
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

/*
 * A second trader, made for this run and removed at the end.
 *
 * Two buyers have to be eligible for the same animal, and farm stock is bought
 * by traders — so the rival here is another trader rather than the abattoir,
 * which cannot bid on a farm listing at all.
 */
const SECOND_TRADER_PHONE = '+254799000222';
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
    // The trigger reads phone from metadata: auth stores it without the
    // leading +, and profiles.phone requires one.
    user_metadata: {
      role: 'TRADER',
      full_name: 'Rival Trader (test)',
      phone: SECOND_TRADER_PHONE,
    },
  });
  if (error !== null) throw new Error('second trader: ' + error.message);
  return data.user.id;
}

const rivalId = await makeSecondTrader();
const rival = await signIn(SECOND_TRADER_PHONE, SECOND_TRADER_PASSWORD);
const vet = await signIn('+254756789012', 'VetOfficer2026');

const { data: species } = await admin.from('species').select('id').eq('key', 'GOAT').single();
const { data: ward } = await admin.from('locations').select('id').eq('level', 'WARD').limit(1).single();

const { data: registered, error: regError } = await farmer.sb.rpc('register_animal', {
  p_species_id: species.id, p_breed_id: null, p_sex: 'MALE',
  p_estimated_age_months: 13, p_weight_kg: 29,
  p_colour_markings: 'Double sale test', p_distinguishing_features: null,
  p_location_id: ward.id,
});
if (regError) throw new Error(`register: ${regError.message}`);
const animal = one(registered);

await vet.sb.rpc('verify_animal', { p_animal_id: animal.id, p_passed: true, p_notes: null });
await farmer.sb.rpc('set_animal_listing', {
  p_animal_id: animal.id, p_list: true, p_asking_price: 10000,
});

console.log('\nbefore any sale is agreed\n');

{
  const { data } = await rival.sb.from('animal_rows')
    .select('sale_agreed').eq('id', animal.id).single();
  check('the marketplace shows it as available', data?.sale_agreed === false, data?.sale_agreed);
}

// Both buyers bid, which is legitimate: this is a marketplace.
const { data: fromTrader } = await trader.sb.rpc('make_offer', {
  p_animal_id: animal.id, p_amount: 10000, p_message: null,
});
const { data: fromRival, error: secondBidError } = await rival.sb.rpc('make_offer', {
  p_animal_id: animal.id, p_amount: 11000, p_message: null,
});
check('two buyers may bid at the same time', secondBidError === null, secondBidError?.message);

console.log('\nthe seller accepts one of them\n');

{
  const { error } = await farmer.sb.rpc('respond_to_offer', {
    p_offer_id: one(fromTrader).id, p_action: 'ACCEPT', p_amount: null, p_message: null,
  });
  check('the first acceptance succeeds', error === null, error?.message);
}

{
  const { data } = await admin.from('offers')
    .select('status').eq('id', one(fromRival).id).single();
  check('the losing offer is superseded, not left waiting',
    data?.status === 'SUPERSEDED', data?.status);
}

console.log('\nthe animal is now spoken for\n');

{
  const { data } = await rival.sb.from('animal_rows')
    .select('sale_agreed').eq('id', animal.id).single();
  check('the marketplace shows it as sold', data?.sale_agreed === true, data?.sale_agreed);
}

{
  // The rival must learn the animal is gone without learning who took it.
  const { data } = await rival.sb.from('transactions').select('id').eq('animal_id', animal.id);
  check('but the rival still cannot read the sale itself', (data ?? []).length === 0);
}

console.log('\nand takes no more offers\n');

{
  const { error } = await rival.sb.rpc('make_offer', {
    p_animal_id: animal.id, p_amount: 12000, p_message: null,
  });
  check('a second buyer cannot bid on it',
    (error?.message ?? '').includes('already sold'), error?.message);
}

{
  // The exact sequence that produced the constraint name on the seller screen.
  const { data: late } = await admin.from('offers')
    .insert({
      animal_id: animal.id, buyer_id: rival.id, seller_id: farmer.id,
      amount: 13000, status: 'PENDING', created_by: rival.id,
    })
    .select().single();

  const { error } = await farmer.sb.rpc('respond_to_offer', {
    p_offer_id: late.id, p_action: 'ACCEPT', p_amount: null, p_message: null,
  });

  const message = error?.message ?? '';
  check('accepting a second offer is refused', error !== null, 'it succeeded');
  check('and says so in words, not a constraint name',
    message.includes('already sold') && !message.includes('duplicate key'),
    message);

  const { data: sales } = await admin.from('transactions').select('id').eq('animal_id', animal.id);
  check('only one sale exists', (sales ?? []).length === 1, `${(sales ?? []).length} sales`);
}

{
  const { error } = await farmer.sb.rpc('respond_to_offer', {
    p_offer_id: one(fromRival).id, p_action: 'COUNTER',
    p_amount: 12500, p_message: null,
  });
  check('nor can the seller re-open haggling on a sold animal', error !== null, error?.message);
}

console.log('\nclearing up what this test created\n');

await admin.from('transactions').delete().eq('animal_id', animal.id);
await admin.from('offers').delete().eq('animal_id', animal.id);
await admin.from('traceability_events').delete().eq('animal_id', animal.id);
await admin.from('health_records').delete().eq('animal_id', animal.id);
await admin.from('animals').delete().eq('id', animal.id);
console.log('     removed 1 animal created by this run');

/*
 * And the rival, who is a fixture rather than a person.
 *
 * Leaving them behind put a row called "Rival Trader (test)" in the county
 * register, where an administrator would find it among real traders.
 */
await admin.auth.admin.deleteUser(rivalId);
console.log('     removed the second trader created by this run');

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
