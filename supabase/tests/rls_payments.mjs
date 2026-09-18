/**
 * M-Pesa: who may pay, what happens when it is not configured, and the
 * simulated route used for demonstrations.
 *
 *   node supabase/tests/rls_payments.mjs
 *
 * The rule that matters: a buyer must not be able to declare themselves paid.
 * Under the cash route that is enforced by making confirmation the seller's
 * act. Under M-Pesa the buyer does start the payment -- it is their phone that
 * rings -- but settlement comes from Safaricom, never from the client.
 *
 * The simulated route exists so the flow can be shown before the Daraja
 * credentials arrive. It is asserted here to stamp `simulated = true`, because
 * a record that cannot be told apart from a real one is worse than no record.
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

const { data: species } = await admin.from('species').select('id').eq('key', 'SHEEP').single();
const { data: ward } = await admin.from('locations').select('id').eq('level', 'WARD').limit(1).single();

/** An accepted sale, ready to be paid for. */
async function acceptedSale(price) {
  const { data, error } = await farmer.sb.rpc('register_animal', {
    p_species_id: species.id, p_breed_id: null, p_sex: 'FEMALE',
    p_estimated_age_months: 16, p_weight_kg: 38,
    p_colour_markings: 'Payment test', p_distinguishing_features: null,
    p_location_id: ward.id,
  });
  if (error) throw new Error(`register: ${error.message}`);
  const animal = one(data);

  await vet.sb.rpc('verify_animal', { p_animal_id: animal.id, p_passed: true, p_notes: null });
  await farmer.sb.rpc('set_animal_listing', {
    p_animal_id: animal.id, p_list: true, p_asking_price: price,
  });
  const { data: offer } = await trader.sb.rpc('make_offer', {
    p_animal_id: animal.id, p_amount: price, p_message: null,
  });
  await farmer.sb.rpc('respond_to_offer', {
    p_offer_id: one(offer).id, p_action: 'ACCEPT', p_amount: null, p_message: null,
  });
  const { data: sale } = await admin
    .from('transactions').select('*').eq('animal_id', animal.id).single();
  return { animal, sale };
}

async function cleanUp(animalId) {
  const { data: txs } = await admin.from('transactions').select('id').eq('animal_id', animalId);
  for (const t of txs ?? []) await admin.from('payments').delete().eq('transaction_id', t.id);
  await admin.from('transactions').delete().eq('animal_id', animalId);
  await admin.from('offers').delete().eq('animal_id', animalId);
  await admin.from('traceability_events').delete().eq('animal_id', animalId);
  await admin.from('health_records').delete().eq('animal_id', animalId);
  await admin.from('animals').delete().eq('id', animalId);
}

console.log('\nphone numbers\n');

{
  const { data: config } = await trader.sb.from('mpesa_config').select('environment').single();
  check('the environment is readable and says sandbox', config?.environment === 'sandbox',
    config?.environment);
}

console.log('\nwho may pay\n');

const first = await acceptedSale(12000);

{
  const { error } = await farmer.sb.rpc('mpesa_request_payment', {
    p_transaction_id: first.sale.id, p_phone: '0712345678',
  });
  check('the seller cannot push a payment prompt to themselves', error !== null, error?.message);
}

{
  const { error } = await processor.sb.rpc('mpesa_request_payment', {
    p_transaction_id: first.sale.id, p_phone: '0712345678',
  });
  check('a stranger cannot pay for somebody else sale', error !== null, error?.message);
}

{
  /*
   * Deliberately reads both ways.
   *
   * Before the Daraja credentials are in Vault this must refuse with a message
   * an administrator can act on, rather than a driver error nobody can. Once
   * they are in, the same call reaches Safaricom — and the number below is a
   * made-up one, so the only acceptable outcomes are a refusal by us or a
   * refusal by them. What must never happen is a silent success.
   */
  const { data, error } = await trader.sb.rpc('mpesa_request_payment', {
    p_transaction_id: first.sale.id, p_phone: '0712345678',
  });
  const message = error?.message ?? '';

  if (message.includes('not configured')) {
    check('an unconfigured gateway refuses with a message an administrator can act on', true);
  } else {
    const pushed = one(data);
    check('a configured gateway either pushes or refuses, never silently succeeds',
      error !== null || (pushed?.checkout_request_id ?? '').length > 0,
      message);
    // Undo the push so the sale is still payable by the assertions below.
    if (pushed?.id) await admin.from('payments').delete().eq('id', pushed.id);
    await admin.from('transactions')
      .update({ payment_status: 'INITIATED' }).eq('id', first.sale.id);
  }
}

{
  const { error } = await trader.sb.rpc('mpesa_request_payment', {
    p_transaction_id: first.sale.id, p_phone: 'not a phone',
  });
  check('a malformed phone number is rejected before anything is sent',
    (error?.message ?? '').includes('Kenyan mobile number'), error?.message);
}

console.log('\nthe simulated route, for demonstrations\n');

{
  const { error } = await farmer.sb.rpc('mpesa_simulate_payment', {
    p_transaction_id: first.sale.id,
  });
  check('only the buyer can simulate a payment', error !== null, error?.message);
}

let payment;
{
  const { data, error } = await trader.sb.rpc('mpesa_simulate_payment', {
    p_transaction_id: first.sale.id,
  });
  payment = one(data);
  check('the buyer can settle a sandbox sale', error === null, error?.message);
  check('the payment is stamped as simulated', payment?.simulated === true);
  check('it is recorded as released', payment?.status === 'RELEASED', payment?.status);
}

{
  const { data } = await admin
    .from('transactions').select('status, payment_status, paid_at')
    .eq('id', first.sale.id).single();
  check('the sale moved to PAYMENT_CONFIRMED', data?.status === 'PAYMENT_CONFIRMED', data?.status);
  check('and carries a paid timestamp', data?.paid_at !== null);
}

{
  const { data } = await admin.from('notifications')
    .select('notification_type').eq('profile_id', farmer.id)
    .eq('notification_type', 'PAYMENT_RECEIVED').limit(1);
  check('the seller is told the money arrived', (data ?? []).length === 1);
}

{
  const { data } = await admin.from('traceability_events')
    .select('event_type, detail').eq('animal_id', first.animal.id)
    .eq('event_type', 'PAYMENT_CONFIRMED').limit(1);
  check('the trail records the payment', (data ?? []).length === 1);
  check('and records that it was simulated', (data ?? [])[0]?.detail?.simulated === true,
    JSON.stringify((data ?? [])[0]?.detail));
}

{
  const { error } = await trader.sb.rpc('mpesa_simulate_payment', {
    p_transaction_id: first.sale.id,
  });
  check('a settled sale cannot be paid twice', error !== null, error?.message);
}

console.log('\nthe handover still follows payment\n');

{
  const { error } = await farmer.sb.rpc('transfer_ownership', { p_transaction_id: first.sale.id });
  check('the seller can now hand the animal over', error === null, error?.message);

  const { error: receiptError } = await trader.sb.rpc('confirm_receipt', {
    p_transaction_id: first.sale.id,
  });
  check('and the buyer closes the sale by confirming receipt', receiptError === null,
    receiptError?.message);

  const { data } = await admin.from('animals').select('owner_id').eq('id', first.animal.id).single();
  check('the buyer owns it', data?.owner_id === trader.id);
}

console.log('\nwho may read a payment\n');

{
  const { data } = await processor.sb.from('payments').select('id').eq('id', payment.id);
  check('an outsider cannot read it', (data ?? []).length === 0);
}

{
  const { data } = await trader.sb.from('payments').select('id').eq('id', payment.id);
  check('the buyer can read their own payment', (data ?? []).length === 1);
}

{
  const { data } = await farmer.sb.from('payments').select('id').eq('id', payment.id);
  check('the seller can see they were paid', (data ?? []).length === 1);
}

{
  // With no UPDATE policy, PostgREST reports success having matched no rows
  // rather than raising — so the assertion is on the stored row, not the call.
  await trader.sb.from('payments')
    .update({ amount: 1, status: 'REFUNDED' }).eq('id', payment.id);
  const { data } = await admin.from('payments')
    .select('amount, status').eq('id', payment.id).single();
  check('a client cannot write a payment directly',
    Number(data?.amount) === 12000 && data?.status === 'RELEASED',
    `${data?.amount} / ${data?.status}`);
}

{
  const { error } = await trader.sb.from('payments').insert({
    transaction_id: first.sale.id, payer_id: trader.id,
    amount: 1, phone: '254700000000',
  });
  check('nor invent one', error !== null, error?.message);
}

{
  const { data } = await trader.sb.rpc('mpesa_secret', { p_name: 'daraja_consumer_secret' });
  check('the Daraja secret is not reachable from a client', data === null || data === undefined);
}

await cleanUp(first.animal.id);

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
