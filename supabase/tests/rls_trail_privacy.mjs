/**
 * A rival sees the animal's history, not what it is being offered.
 *
 *   node supabase/tests/rls_trail_privacy.mjs
 *
 * Found by looking at a brand-new farmer's home screen. The account owned no
 * livestock and had done nothing, and its activity feed read:
 *
 *   CML-000001 — payment confirmed    Ahmed Hassan
 *   CML-000001 — offer accepted       Ahmed Hassan
 *   CML-000001 — offer received       Fatuma Noor
 *
 * `offers` and `transactions` are closed to everyone but the two parties, and
 * has_live_sale returns a bare boolean so a rival learns an animal is spoken
 * for without learning the price. The traceability trail was telling them
 * anyway, in sentences, because a listed animal's history is public by design.
 *
 * Provenance must stay public — it is what a buyer inspects before committing
 * money. Only the haggling is private.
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
  p_colour_markings: 'Trail privacy test', p_distinguishing_features: null,
  p_location_id: ward.id,
});
if (regError) throw new Error(`register: ${regError.message}`);
const animal = one(created);

await vet.sb.rpc('verify_animal', { p_animal_id: animal.id, p_passed: true, p_notes: 'Fit' });
await farmer.sb.rpc('set_animal_listing', {
  p_animal_id: animal.id, p_list: true, p_asking_price: 21000,
});

// Both bid; the farmer accepts the trader. The processor is the losing bidder,
// which is the sharper case: they took part in the bidding but not in the sale,
// so they may read their own offer and nothing about the one that beat it.
const { data: offer } = await trader.sb.rpc('make_offer', {
  p_animal_id: animal.id, p_amount: 20000, p_message: null,
});
await processor.sb.rpc('make_offer', {
  p_animal_id: animal.id, p_amount: 19000, p_message: null,
});
await farmer.sb.rpc('respond_to_offer', {
  p_offer_id: one(offer).id, p_action: 'ACCEPT', p_amount: null, p_message: null,
});
const { data: sale } = await admin
  .from('transactions').select('id').eq('animal_id', animal.id).single();
await farmer.sb.rpc('confirm_payment', { p_transaction_id: sale.id });

const COMMERCIAL = ['OFFER_RECEIVED', 'OFFER_ACCEPTED', 'PAYMENT_CONFIRMED'];

async function trailFor(who) {
  const { data } = await who.sb
    .from('traceability_events')
    .select('event_type')
    .eq('animal_id', animal.id);
  return (data ?? []).map((r) => r.event_type);
}

console.log('\nwhat an uninvolved buyer can read\n');

{
  const seen = await trailFor(processor);

  // The losing bidder wrote one OFFER_RECEIVED themselves and may read it.
  // What they must not see is the acceptance or the payment on the sale that
  // beat them — that is the price their competitor agreed.
  const leaked = seen.filter((t) => t === 'OFFER_ACCEPTED' || t === 'PAYMENT_CONFIRMED');
  check('a losing bidder never sees the offer that beat them', leaked.length === 0,
    leaked.join(', '));
  check('though they can still read the offer they made themselves',
    seen.includes('OFFER_RECEIVED'), seen.join(', '));

  const { data: theirs } = await processor.sb
    .from('traceability_events')
    .select('actor_id')
    .eq('animal_id', animal.id)
    .eq('event_type', 'OFFER_RECEIVED');
  check('and only their own offer, not their rival bid',
    (theirs ?? []).every((r) => r.actor_id === processor.id),
    `${(theirs ?? []).length} offer events visible`);

  check('but can still read its provenance', seen.includes('REGISTERED') && seen.includes('VERIFIED'),
    seen.join(', '));
  check('including that it was listed', seen.includes('LISTED_FOR_SALE'), seen.join(', '));
}

console.log('\nwhat the people involved can read\n');

{
  const seen = await trailFor(farmer);
  check('the seller sees the whole trail',
    COMMERCIAL.every((t) => seen.includes(t)), seen.join(', '));
}

{
  const seen = await trailFor(trader);
  check('the buyer sees the offer they made', seen.includes('OFFER_RECEIVED'), seen.join(', '));
  check('and that it was accepted', seen.includes('OFFER_ACCEPTED'), seen.join(', '));
}

{
  const seen = await trailFor(county);
  check('the administrator sees everything, for disputes',
    COMMERCIAL.every((t) => seen.includes(t)), seen.join(', '));
}

{
  const seen = await trailFor(vet);
  const leaked = seen.filter((t) => COMMERCIAL.includes(t));
  check('a veterinary officer sees health and movement but not the haggling',
    leaked.length === 0, leaked.join(', '));
  check('and still sees the whole county register',
    seen.includes('REGISTERED') && seen.includes('VERIFIED'), seen.join(', '));
}

console.log('\nand the same holds once it is no longer listed\n');

{
  // Ownership moves; the animal leaves the marketplace. A rival should lose
  // even the provenance at that point, because it is nobody's business.
  await farmer.sb.rpc('transfer_ownership', { p_transaction_id: sale.id });

  const seen = await trailFor(processor);

  // Provenance is public only while the animal is on the market. Once it is
  // sold and gone, a rival keeps nothing but the record of their own bid, which
  // they are entitled to for as long as it exists.
  check('a rival loses the provenance once it is off the market',
    !seen.includes('REGISTERED') &&
      !seen.includes('VERIFIED') &&
      !seen.includes('LISTED_FOR_SALE'),
    seen.join(', '));
  check('keeping only the record of their own bid',
    seen.every((t) => t === 'OFFER_RECEIVED'), seen.join(', '));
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
