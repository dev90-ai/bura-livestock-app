/**
 * The chain is visible. What anybody paid is not.
 *
 *   node supabase/tests/rls_trade_privacy.mjs
 *
 * A trader buys low from a farmer and sells high to an abattoir, and that
 * margin is the entire reason the role exists. It survives only if the abattoir
 * cannot see what the trader paid — which turned out to leak three separate
 * ways:
 *
 *   1. The abattoir could browse farm listings and read the asking price.
 *   2. It could make an offer on one, cutting the trader out entirely.
 *   3. Failing both, it could open a trader's animal and read the farmer's
 *      original price straight out of the traceability trail.
 *
 * Times leak the same thing. A trail showing an animal listed by a farmer and
 * re-listed by a trader within the hour states the terms as plainly as the
 * figures would.
 *
 * What stays public is the product: registered, cleared by a vet, changed
 * hands, inspected, slaughtered, batched. Provenance in full, terms in none.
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
const vet = await signIn('+254756789012', 'VetOfficer2026');
const county = await signIn('+254778901234', 'CountyAdmin2026');

const { data: species } = await admin.from('species').select('id').eq('key', 'SHEEP').single();
const { data: ward } = await admin.from('locations').select('id').eq('level', 'WARD').limit(1).single();

const { data: created, error: regError } = await farmer.sb.rpc('register_animal', {
  p_species_id: species.id, p_breed_id: null, p_sex: 'FEMALE',
  p_estimated_age_months: 19, p_weight_kg: 40,
  p_colour_markings: 'Trade privacy test', p_distinguishing_features: null,
  p_location_id: ward.id,
});
if (regError) throw new Error(`register: ${regError.message}`);
const animal = created === null ? null : one(created);

await vet.sb.rpc('verify_animal', { p_animal_id: animal.id, p_passed: true, p_notes: 'Fit' });

// The farmer lists at 21,000. This is the figure the abattoir must never see.
await farmer.sb.rpc('set_animal_listing', {
  p_animal_id: animal.id, p_list: true, p_asking_price: 21000,
});

const COMMERCIAL = ['OFFER_RECEIVED', 'OFFER_ACCEPTED', 'PAYMENT_CONFIRMED'];

/** The trail as the app reads it: through the function that redacts. */
async function trailFor(who) {
  const { data } = await who.sb.rpc('animal_trail', { p_animal_id: animal.id });
  return data ?? [];
}

const kindsOf = (rows) => rows.map((r) => r.event_type);

console.log('\nan abattoir cannot see farm stock at all\n');

{
  const { data } = await processor.sb
    .from('animal_rows').select('code, asking_price').eq('id', animal.id);
  check('a farm listing is invisible to a processing facility', (data ?? []).length === 0,
    JSON.stringify(data));
}

{
  const { error } = await processor.sb.rpc('make_offer', {
    p_animal_id: animal.id, p_amount: 25000, p_message: null,
  });
  check('and it cannot buy one',
    (error?.message ?? '').includes('through a trader'), error?.message);
}

{
  const { data } = await trader.sb
    .from('animal_rows').select('asking_price').eq('id', animal.id).maybeSingle();
  check('the trader who buys from farmers does see it',
    Number(data?.asking_price) === 21000, data?.asking_price);
}

console.log('\nthe trader buys it and offers it on\n');

const { data: offer } = await trader.sb.rpc('make_offer', {
  p_animal_id: animal.id, p_amount: 20000, p_message: null,
});
await farmer.sb.rpc('respond_to_offer', {
  p_offer_id: one(offer).id, p_action: 'ACCEPT', p_amount: null, p_message: null,
});
const { data: sale } = await admin
  .from('transactions').select('id').eq('animal_id', animal.id).single();
await farmer.sb.rpc('confirm_payment', { p_transaction_id: sale.id });
await farmer.sb.rpc('transfer_ownership', { p_transaction_id: sale.id });
await trader.sb.rpc('confirm_receipt', { p_transaction_id: sale.id });

// Bought at 20,000, offered on at 32,000. The margin.
await trader.sb.rpc('set_animal_listing', {
  p_animal_id: animal.id, p_list: true, p_asking_price: 32000,
});

{
  const { data } = await processor.sb
    .from('animal_rows').select('asking_price').eq('id', animal.id).maybeSingle();
  check('now the abattoir sees it', Number(data?.asking_price) === 32000, data?.asking_price);
}

console.log('\nbut never what the trader paid for it\n');

{
  const rows = await trailFor(processor);
  const kinds = kindsOf(rows);

  check('the abattoir can read the provenance',
    kinds.includes('REGISTERED') && kinds.includes('VERIFIED'), kinds.join(', '));
  check('including that it changed hands once already',
    kinds.includes('OWNERSHIP_TRANSFERRED'), kinds.join(', '));

  const leaked = kinds.filter((t) => COMMERCIAL.includes(t));
  check('but none of the offers, acceptances or payments', leaked.length === 0,
    leaked.join(', '));

  check('and no times, which would date the flip',
    rows.every((r) => r.occurred_at === null),
    JSON.stringify(rows.map((r) => r.occurred_at).filter(Boolean)));

  check('the order of events survives, which is what provenance needs',
    rows.every((r) => Number(r.step) > 0), JSON.stringify(rows.map((r) => r.step)));
}

{
  // The table itself, not the redacting function. Belt and braces: the price
  // lives in `detail`, and row level security cannot blank a column.
  const { data } = await processor.sb
    .from('traceability_events').select('event_type, detail').eq('animal_id', animal.id);
  check('the raw trail is closed to it entirely', (data ?? []).length === 0,
    `${(data ?? []).length} rows`);
}

console.log('\nthe people in the trade see everything\n');

{
  const rows = await trailFor(trader);
  check('the trader sees the whole trail',
    COMMERCIAL.every((t) => kindsOf(rows).includes(t)), kindsOf(rows).join(', '));
  check('with times', rows.some((r) => r.occurred_at !== null));
}

{
  const rows = await trailFor(farmer);
  check('so does the farmer who sold it',
    COMMERCIAL.every((t) => kindsOf(rows).includes(t)), kindsOf(rows).join(', '));
}

{
  const rows = await trailFor(county);
  check('and the county office, for disputes',
    COMMERCIAL.every((t) => kindsOf(rows).includes(t)), kindsOf(rows).join(', '));
  check('with times', rows.some((r) => r.occurred_at !== null));
}

{
  const rows = await trailFor(vet);
  const leaked = kindsOf(rows).filter((t) => COMMERCIAL.includes(t));
  check('a veterinary officer sees the health record but not the haggling',
    leaked.length === 0, leaked.join(', '));
  check('and keeps the times, which a disease investigation needs',
    rows.some((r) => r.occurred_at !== null));
}

console.log('\nclearing up what this test created\n');

await admin.from('transactions').delete().eq('animal_id', animal.id);
await admin.from('offers').delete().eq('animal_id', animal.id);
await admin.from('traceability_events').delete().eq('animal_id', animal.id);
await admin.from('health_records').delete().eq('animal_id', animal.id);
await admin.from('animals').delete().eq('id', animal.id);
console.log('     removed 1 animal created by this run');

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
