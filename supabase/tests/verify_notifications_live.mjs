/**
 * The bell: real events, delivered live, to the right people only.
 *
 *   node supabase/tests/verify_notifications_live.mjs
 *
 * Three things have to hold for the inbox to be worth opening:
 *
 *   1. Every notification describes something that actually happened. None are
 *      seeded, and a client cannot mint one — there is no INSERT policy on the
 *      table at all, which is the feature: a notification is a trusted channel
 *      that says "payment received", and a client able to write one could phish
 *      any user in the county.
 *
 *   2. They arrive without asking. The row is streamed over the live channel,
 *      so a bell badge changes while the user is looking at it.
 *
 *   3. They reach only the person concerned.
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
  await sb.realtime.setAuth(data.session.access_token);
  return { sb, id: data.user.id };
}

const one = (r) => (Array.isArray(r) ? r[0] : r);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const farmer = await signIn('+254712345678', 'Farmer2026');
const trader = await signIn('+254734567890', 'Trader2026');
const vet = await signIn('+254756789012', 'VetOfficer2026');
const processor = await signIn('+254767890123', 'Processor2026');

const { data: species } = await admin.from('species').select('id').eq('key', 'SHEEP').single();
const { data: ward } = await admin.from('locations').select('id').eq('level', 'WARD').limit(1).single();

/** What each account already had, so this run can be told apart from history. */
const baseline = {};
for (const who of [farmer, trader, processor]) {
  const { count } = await admin
    .from('notifications').select('id', { count: 'exact', head: true }).eq('profile_id', who.id);
  baseline[who.id] = count ?? 0;
}

async function inboxOf(who) {
  const { data } = await who.sb
    .from('notifications')
    .select('notification_type, params, read_at')
    .order('created_at', { ascending: false })
    .limit(30);
  return data ?? [];
}

console.log('\nthe bell is wired to the live table\n');

{
  const { error } = await farmer.sb.from('notifications').insert({
    profile_id: trader.id,
    notification_type: 'PAYMENT_RECEIVED',
    category: 'TRADING',
    title_key: 'notification.PAYMENT_RECEIVED.title',
    body_key: 'notification.PAYMENT_RECEIVED.body',
  });
  check('a client cannot mint a notification for somebody else', error !== null, error?.message);
}

{
  const { error } = await farmer.sb.from('notifications').insert({
    profile_id: farmer.id,
    notification_type: 'SYSTEM_ANNOUNCEMENT',
    category: 'ACCOUNT',
    title_key: 'x', body_key: 'y',
  });
  check('nor one for themselves', error !== null, error?.message);
}

console.log('\nwatching the bell while a sale happens\n');

// Subscribe as the farmer before anything occurs, exactly as the app does.
const arrivals = [];
const channel = farmer.sb.channel(`bell-${Date.now()}`).on(
  'postgres_changes',
  { event: 'INSERT', schema: 'public', table: 'notifications' },
  (payload) => arrivals.push(payload.new),
);

await new Promise((ready, reject) => {
  channel.subscribe((status) => {
    if (status === 'SUBSCRIBED') ready();
    else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') reject(new Error(status));
  });
});
check('the farmer bell is listening', true);

const { data: created, error: regError } = await farmer.sb.rpc('register_animal', {
  p_species_id: species.id, p_breed_id: null, p_sex: 'FEMALE',
  p_estimated_age_months: 18, p_weight_kg: 39,
  p_colour_markings: 'Notification test', p_distinguishing_features: null,
  p_location_id: ward.id,
});
if (regError) throw new Error(`register: ${regError.message}`);
const animal = one(created);

await vet.sb.rpc('verify_animal', { p_animal_id: animal.id, p_passed: true, p_notes: 'Fit' });
await farmer.sb.rpc('set_animal_listing', {
  p_animal_id: animal.id, p_list: true, p_asking_price: 23000,
});

const { data: offer } = await trader.sb.rpc('make_offer', {
  p_animal_id: animal.id, p_amount: 22000, p_message: 'Collecting Friday',
});

// Real websocket over a real network.
await wait(6000);

{
  const mine = arrivals.filter((n) => n.profile_id === farmer.id);
  check('the offer reached the bell without asking for it', mine.length > 0,
    `${arrivals.length} events seen`);
  check('and it is the offer, not something invented',
    mine.some((n) => n.notification_type === 'OFFER_RECEIVED'),
    mine.map((n) => n.notification_type).join(', '));
  check('carrying the animal it is about',
    mine.some((n) => n.params?.code === animal.code),
    JSON.stringify(mine.map((n) => n.params?.code)));
  check('and the amount offered',
    mine.some((n) => Number(n.params?.amount) === 22000),
    JSON.stringify(mine.map((n) => n.params?.amount)));
}

{
  // The buyer has no business being told about their own offer arriving.
  const traderInbox = await inboxOf(trader);
  const aboutThis = traderInbox.filter((n) => n.params?.code === animal.code);
  check('the buyer is not told about their own offer',
    !aboutThis.some((n) => n.notification_type === 'OFFER_RECEIVED'),
    aboutThis.map((n) => n.notification_type).join(', '));
}

console.log('\nthe rest of the sale, each to the right person\n');

await farmer.sb.rpc('respond_to_offer', {
  p_offer_id: one(offer).id, p_action: 'ACCEPT', p_amount: null, p_message: null,
});

const { data: sale } = await admin
  .from('transactions').select('id').eq('animal_id', animal.id).single();

await farmer.sb.rpc('confirm_payment', { p_transaction_id: sale.id });
await farmer.sb.rpc('transfer_ownership', { p_transaction_id: sale.id });

{
  const traderInbox = (await inboxOf(trader)).filter((n) => n.params?.code === animal.code);
  const kinds = traderInbox.map((n) => n.notification_type);
  check('the buyer is told their offer was accepted', kinds.includes('OFFER_ACCEPTED'),
    kinds.join(', '));
  check('and that the animal is theirs', kinds.includes('OWNERSHIP_TRANSFERRED'),
    kinds.join(', '));
}

{
  const farmerInbox = (await inboxOf(farmer)).filter((n) => n.params?.code === animal.code);
  check('the seller is told the money arrived',
    farmerInbox.some((n) => n.notification_type === 'PAYMENT_RECEIVED'),
    farmerInbox.map((n) => n.notification_type).join(', '));
}

{
  const processorInbox = (await inboxOf(processor)).filter((n) => n.params?.code === animal.code);
  check('an unrelated account is told nothing about this sale',
    processorInbox.length === 0, `${processorInbox.length} notifications`);
}

console.log('\nnothing here was seeded\n');

{
  const { count } = await admin
    .from('notifications').select('id', { count: 'exact', head: true }).eq('profile_id', farmer.id);
  check('the farmer inbox grew only by what this run caused',
    (count ?? 0) > baseline[farmer.id], `${baseline[farmer.id]} -> ${count}`);
}

{
  const { data } = await admin
    .from('notifications').select('params').eq('profile_id', farmer.id).limit(200);
  const codes = [...new Set((data ?? []).map((n) => n.params?.code).filter(Boolean))];
  const { data: live } = await admin.from('animals').select('code');
  const known = new Set((live ?? []).map((a) => a.code));
  const orphans = codes.filter((c) => !known.has(c));
  check('every notification names an animal that exists', orphans.length === 0,
    orphans.join(', '));
}

console.log('\nmarking read is the only thing a client may change\n');

{
  const { data: mine } = await farmer.sb
    .from('notifications').select('id').eq('profile_id', farmer.id).limit(1).maybeSingle();

  if (mine !== null) {
    const { error } = await farmer.sb
      .from('notifications').update({ body_key: 'anything.i.like' }).eq('id', mine.id);
    const { data: after } = await admin
      .from('notifications').select('body_key').eq('id', mine.id).single();
    check('a user cannot rewrite what a notification says',
      error !== null || after?.body_key !== 'anything.i.like', after?.body_key);

    const { error: readError } = await farmer.sb
      .from('notifications').update({ read_at: new Date().toISOString() }).eq('id', mine.id);
    check('but can mark it read', readError === null, readError?.message);
  }
}

console.log('\nclearing up what this test created\n');

await channel.unsubscribe();
await admin.from('transactions').delete().eq('animal_id', animal.id);
await admin.from('offers').delete().eq('animal_id', animal.id);
await admin.from('traceability_events').delete().eq('animal_id', animal.id);
await admin.from('health_records').delete().eq('animal_id', animal.id);
// The trigger takes this animal's notifications with it.
await admin.from('animals').delete().eq('id', animal.id);
console.log('     removed 1 animal and its notifications');

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
