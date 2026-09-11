/**
 * Seed the presentation inbox.
 *
 *   node supabase/seed-notifications.mjs
 *
 * Uses the service-role key, because the `notifications` table has no INSERT
 * policy — a client cannot mint one, which is the whole point of that design.
 * This is what a server-side minting job would do.
 *
 * The rows deliberately match the eight seeded animals and the five real
 * accounts, so a notification about COW-000001 refers to an animal the
 * marketplace actually lists. Nothing here is lorem ipsum.
 *
 * Idempotent: it clears each account's inbox first, so re-running gives the
 * same demo rather than stacking duplicates.
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));

const env = {};
for (const line of readFileSync(resolve(here, '..', '.env.server'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
  if (m) env[m[1]] = m[2].trim().replace(/^"(.*)"$/, '$1');
}

const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

/** Hours ago -> ISO, so the inbox reads as a plausible recent history. */
function ago(hours) {
  return new Date(Date.now() - hours * 3_600_000).toISOString();
}

const INBOX = {
  '+254712345678': [
    // Ahmed, farmer. His two listed animals and the one under offer.
    {
      type: 'OFFER_RECEIVED',
      category: 'TRADING',
      params: { buyer: 'Amina Salim', amount: '18,000', code: 'SHP-000001' },
      deep_link: '/animal/SHP-000001',
      hours: 4,
      read: false,
    },
    {
      type: 'ANIMAL_VERIFIED',
      category: 'HEALTH',
      params: { code: 'COW-000001', actor: 'Dr Omar Hassan' },
      deep_link: '/animal/COW-000001',
      hours: 27,
      read: false,
    },
    {
      type: 'PAYMENT_RECEIVED',
      category: 'TRADING',
      params: { amount: '11,400', code: 'GOT-000002' },
      deep_link: '/animal/GOT-000002',
      hours: 52,
      read: true,
    },
  ],

  '+254734567890': [
    // Amina, trader. The camel awaiting a permit and the goat in transit.
    {
      type: 'PERMIT_APPROVED',
      category: 'MOVEMENT',
      params: { code: 'CML-000001', from: 'Hirimani', to: 'Hola' },
      deep_link: '/animal/CML-000001',
      hours: 2,
      read: false,
    },
    {
      type: 'PROCESSING_UPDATE',
      category: 'PROCESSING',
      params: { code: 'GOT-000003', stage: 'in transit', facility: 'Bura Modern Abattoir' },
      deep_link: '/animal/GOT-000003',
      hours: 6,
      read: false,
    },
    {
      type: 'SAVED_SEARCH_MATCH',
      category: 'TRADING',
      params: { code: 'COW-000001', breed: 'Orma Boran', ward: 'Chewele', amount: '89,000' },
      deep_link: '/animal/COW-000001',
      hours: 20,
      read: false,
    },
    {
      type: 'SYSTEM_ANNOUNCEMENT',
      category: 'ACCOUNT',
      params: { note: 'Hola livestock market moves to Tuesdays from October.' },
      deep_link: null,
      hours: 48,
      read: true,
    },
  ],

  '+254756789012': [
    // Dr Omar, veterinary officer.
    {
      type: 'OUTBREAK_ALERT',
      category: 'HEALTH',
      params: { disease: 'Lumpy skin disease', ward: 'Hirimani' },
      deep_link: null,
      hours: 3,
      read: false,
    },
    {
      type: 'VACCINATION_DUE',
      category: 'HEALTH',
      params: { code: 'CML-000001', vaccine: 'CCPP', days: 6 },
      deep_link: '/animal/CML-000001',
      hours: 11,
      read: false,
    },
    {
      type: 'ANIMAL_VERIFIED',
      category: 'HEALTH',
      params: { code: 'GOT-000001', actor: 'you' },
      deep_link: '/animal/GOT-000001',
      hours: 30,
      read: true,
    },
  ],

  '+254767890123': [
    // Fatuma, processor.
    {
      type: 'PROCESSING_UPDATE',
      category: 'PROCESSING',
      params: { code: 'COW-000002', stage: 'received', facility: 'Bura Modern Abattoir' },
      deep_link: '/animal/COW-000002',
      hours: 1,
      read: false,
    },
    {
      type: 'READY_FOR_COLLECTION',
      category: 'PROCESSING',
      params: { code: 'MB-000800', facility: 'Bura Modern Abattoir' },
      deep_link: null,
      hours: 9,
      read: false,
    },
    {
      type: 'PAYMENT_CONFIRMED',
      category: 'TRADING',
      params: { amount: '10,800', code: 'SHP-000002' },
      deep_link: '/animal/SHP-000002',
      hours: 40,
      read: true,
    },
  ],

  '+254778901234': [
    // Grace, county administrator.
    {
      type: 'ACCOUNT_VERIFICATION_RESULT',
      category: 'ACCOUNT',
      params: { name: 'Kipande Traders Ltd' },
      deep_link: null,
      hours: 5,
      read: false,
    },
    {
      type: 'ANIMAL_FLAGGED',
      category: 'SECURITY',
      params: { code: 'CML-000001', reason: 'awaiting movement clearance' },
      deep_link: '/animal/CML-000001',
      hours: 12,
      read: false,
    },
    {
      type: 'SYSTEM_ANNOUNCEMENT',
      category: 'ACCOUNT',
      params: { note: 'Quarterly livestock census opens on 1 October.' },
      deep_link: null,
      hours: 36,
      read: true,
    },
  ],
};

const { data: profiles, error: profileError } = await admin
  .from('profiles')
  .select('id, phone, full_name');

if (profileError) {
  console.error('could not read profiles:', profileError.message);
  process.exit(1);
}

let total = 0;

for (const [phone, seeds] of Object.entries(INBOX)) {
  const profile = profiles.find((p) => p.phone === phone);
  if (!profile) {
    console.log(`  SKIP    no account for ${phone}`);
    continue;
  }

  // Clear first so re-running is idempotent rather than cumulative.
  await admin.from('notifications').delete().eq('profile_id', profile.id);

  const rows = seeds.map((seed) => ({
    profile_id: profile.id,
    notification_type: seed.type,
    category: seed.category,
    title_key: `notification.${seed.type}.title`,
    body_key: `notification.${seed.type}.body`,
    params: seed.params,
    deep_link: seed.deep_link,
    read_at: seed.read ? ago(seed.hours - 1) : null,
    created_at: ago(seed.hours),
  }));

  const { error } = await admin.from('notifications').insert(rows);
  if (error) {
    console.error(`  FAIL    ${profile.full_name}: ${error.message}`);
    continue;
  }

  const unread = rows.filter((r) => r.read_at === null).length;
  console.log(
    `  ${profile.full_name.padEnd(16)} ${String(rows.length).padStart(2)} notifications, ${unread} unread`,
  );
  total += rows.length;
}

console.log(`\nDone. ${total} notifications seeded.`);
