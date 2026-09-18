/**
 * A real STK push against the Daraja sandbox.
 *
 *   node supabase/tests/verify_mpesa.mjs
 *
 * The other payment tests assert the rules without ever contacting Safaricom.
 * This one contacts Safaricom, because the rules being right is not the same
 * as the integration working — the first attempt at this failed for an hour on
 * a base64 newline that no rule could have caught.
 *
 * Uses Safaricom's published sandbox test number. Nothing here moves money.
 * It cleans up the animal and the sale it creates.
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

/** Safaricom's own sandbox test subscriber. */
const TEST_MSISDN = '254708374149';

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
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const farmer = await signIn('+254712345678', 'Farmer2026');
const trader = await signIn('+254734567890', 'Trader2026');
const vet = await signIn('+254756789012', 'VetOfficer2026');

const { data: species } = await admin.from('species').select('id').eq('key', 'GOAT').single();
const { data: ward } = await admin.from('locations').select('id').eq('level', 'WARD').limit(1).single();

console.log('\nsetting up a sale\n');

const { data: created, error: regError } = await farmer.sb.rpc('register_animal', {
  p_species_id: species.id, p_breed_id: null, p_sex: 'MALE',
  p_estimated_age_months: 14, p_weight_kg: 30,
  p_colour_markings: 'M-Pesa sandbox check', p_distinguishing_features: null,
  p_location_id: ward.id,
});
if (regError) throw new Error(`register: ${regError.message}`);
const animal = one(created);

await vet.sb.rpc('verify_animal', { p_animal_id: animal.id, p_passed: true, p_notes: null });
await farmer.sb.rpc('set_animal_listing', {
  p_animal_id: animal.id, p_list: true, p_asking_price: 1,
});
const { data: offer } = await trader.sb.rpc('make_offer', {
  p_animal_id: animal.id, p_amount: 1, p_message: null,
});
await farmer.sb.rpc('respond_to_offer', {
  p_offer_id: one(offer).id, p_action: 'ACCEPT', p_amount: null, p_message: null,
});
const { data: sale } = await admin
  .from('transactions').select('*').eq('animal_id', animal.id).single();

check('a sale is waiting to be paid', sale?.status === 'OFFER_ACCEPTED', sale?.status);

console.log('\nthe push\n');

let payment = null;
{
  const { data, error } = await trader.sb.rpc('mpesa_request_payment', {
    p_transaction_id: sale.id, p_phone: TEST_MSISDN,
  });
  payment = one(data);
  check('Safaricom accepted the STK push', error === null, error?.message);
  check('a checkout id came back', (payment?.checkout_request_id ?? '').length > 0,
    payment?.checkout_request_id);
  check('the payment is recorded as pushed', payment?.status === 'STK_PUSHED', payment?.status);
  check('it is not marked simulated', payment?.simulated === false);

  if (payment?.checkout_request_id) {
    console.log(`     checkout: ${payment.checkout_request_id}`);
  }
}

if (payment?.id) {
  console.log('\nasking Safaricom what happened\n');

  // Nobody is holding the sandbox handset, so this will not be approved. What
  // is being proven is that the query round trip works and the answer is
  // recorded — not that a payment succeeds.
  let last = null;
  for (let i = 0; i < 3; i++) {
    await wait(5000);
    const { data, error } = await trader.sb.rpc('mpesa_check_payment', {
      p_payment_id: payment.id,
    });
    if (error) {
      check('the status query round trip works', false, error.message);
      last = null;
      break;
    }
    last = one(data);
    console.log(`     poll ${i + 1}: ${last.status}` +
                `${last.result_desc ? ` — ${last.result_desc}` : ''}`);
    if (last.status !== 'STK_PUSHED' && last.status !== 'INITIATED') break;
  }

  if (last !== null) {
    check('the status query round trip works', true);
    check('the payment was not silently marked paid',
      last.status !== 'RELEASED' || last.result_code === 0,
      `${last.status} / ${last.result_code}`);
  }
}

console.log('\nclearing up\n');

await admin.from('payments').delete().eq('transaction_id', sale.id);
await admin.from('transactions').delete().eq('animal_id', animal.id);
await admin.from('offers').delete().eq('animal_id', animal.id);
await admin.from('traceability_events').delete().eq('animal_id', animal.id);
await admin.from('health_records').delete().eq('animal_id', animal.id);
await admin.from('animals').delete().eq('id', animal.id);
console.log('     removed');

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
