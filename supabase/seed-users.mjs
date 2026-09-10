/**
 * Create the five presentation accounts in Supabase Auth.
 *
 *   node supabase/seed-users.mjs
 *
 * Uses the service-role key, so it runs ONLY from a machine holding
 * .env.server. Never bundle or deploy this.
 *
 * Two details worth knowing:
 *
 * 1. Users are created with `phone_confirm` and `email_confirm` already true.
 *    Confirming a phone normally requires an SMS provider, which is not
 *    configured -- and a presentation should not depend on a text message
 *    arriving.
 *
 *    Confirming the number is not sufficient on its own: password login by
 *    phone also needs the phone provider switched on for the project
 *    (Authentication > Sign In / Providers > Phone), otherwise every attempt
 *    fails with "Phone logins are disabled" no matter how the user was
 *    created. Enabling it does NOT require Twilio credentials -- those are
 *    only needed to actually send an OTP, which this seed sidesteps.
 *
 * 2. Grace is created as a FARMER and then promoted. `handle_new_user`
 *    deliberately refuses to mint an administrator from sign-up metadata, so
 *    the only way to get one is a privileged update afterwards — which is
 *    exactly the property the RLS tests assert.
 *
 * Idempotent: re-running updates the existing rows rather than failing.
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const envPath = resolve(here, '..', '.env.server');

/** Minimal .env reader — avoids a dependency for four lines of parsing. */
function loadEnv(path) {
  const out = {};
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (m) out[m[1]] = m[2].trim().replace(/^"(.*)"$/, '$1');
  }
  return out;
}

const env = loadEnv(envPath);
const url = env.SUPABASE_URL;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env.server');
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const WARD = {
  CHEWELE: '10c00000-0000-4000-8000-000000000031',
  HIRIMANI: '10c00000-0000-4000-8000-000000000032',
  KINAKOMBA: '10c00000-0000-4000-8000-000000000011',
};

/**
 * The five presentation accounts.
 *
 * Passwords satisfy the app's own rules: 8+ characters, mixed case, a digit.
 */
const ACCOUNTS = [
  {
    name: 'Ahmed Hassan',
    role: 'FARMER',
    phone: '+254712345678',
    email: 'ahmed.hassan@buralivestock.demo',
    password: 'Farmer2026',
    ward: WARD.CHEWELE,
    rating: 4.7,
    transactions: 14,
    farmer: { national_id: '23456789', declared_herd_size: 34 },
  },
  {
    name: 'Amina Salim',
    role: 'TRADER',
    phone: '+254734567890',
    email: 'amina.salim@buralivestock.demo',
    password: 'Trader2026',
    ward: WARD.HIRIMANI,
    rating: 4.8,
    transactions: 37,
    business: {
      business_name: 'Kipande Traders Ltd',
      licence_number: 'TRC/LVS/2024/0198',
      kra_pin: 'A012345678Z',
      business_type: 'TRADER',
      facility_address: 'Hola Town, opposite the livestock market',
    },
  },
  {
    name: 'Dr Omar Hassan',
    role: 'VET_OFFICER',
    phone: '+254756789012',
    email: 'omar.hassan@buralivestock.demo',
    password: 'VetOfficer2026',
    ward: WARD.CHEWELE,
    vet: {
      registration_number: 'KVB/2019/4471',
      practice_licence_number: 'TRC/VET/2026/018',
      inspections_completed: 76,
    },
  },
  {
    name: 'Fatuma Noor',
    role: 'PROCESSOR',
    phone: '+254767890123',
    email: 'fatuma.noor@buralivestock.demo',
    password: 'Processor2026',
    ward: WARD.HIRIMANI,
    rating: 4.6,
    transactions: 52,
    business: {
      business_name: 'Bura Modern Abattoir',
      licence_number: 'TRC/ABT/2023/0031',
      kra_pin: 'A445566778C',
      business_type: 'ABATTOIR',
      facility_address: 'Bura Town, industrial area',
    },
  },
  {
    name: 'Grace Wanjiku',
    // Created as FARMER then promoted: the sign-up trigger refuses ADMIN.
    role: 'ADMIN',
    phone: '+254778901234',
    email: 'grace.wanjiku@buralivestock.demo',
    password: 'CountyAdmin2026',
    ward: null,
  },
];

/** Find an existing auth user by phone, paging through the admin list. */
async function findByPhone(phone) {
  const wanted = phone.replace('+', '');
  for (let page = 1; page <= 10; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.phone === wanted || u.phone === phone);
    if (hit) return hit;
    if (data.users.length < 200) return undefined;
  }
  return undefined;
}

async function upsertAccount(account) {
  const existing = await findByPhone(account.phone);
  let userId;

  if (existing) {
    const { data, error } = await admin.auth.admin.updateUserById(existing.id, {
      password: account.password,
      email: account.email,
      phone: account.phone,
      email_confirm: true,
      phone_confirm: true,
      user_metadata: { role: account.role, full_name: account.name },
    });
    if (error) throw new Error(`update ${account.name}: ${error.message}`);
    userId = data.user.id;
    console.log(`  updated  ${account.name}`);
  } else {
    const { data, error } = await admin.auth.admin.createUser({
      email: account.email,
      phone: account.phone,
      password: account.password,
      email_confirm: true,
      phone_confirm: true,
      user_metadata: {
        // The trigger reads this. ADMIN here would be refused, which is why
        // Grace is promoted afterwards instead.
        role: account.role === 'ADMIN' ? 'FARMER' : account.role,
        full_name: account.name,
        phone: account.phone,
      },
    });
    if (error) throw new Error(`create ${account.name}: ${error.message}`);
    userId = data.user.id;
    console.log(`  created  ${account.name}`);
  }

  // Profile row exists via the trigger; fill in what sign-up cannot know.
  // Runs as service_role, a trusted server context, so the column guard
  // permits role and verification changes here.
  const { error: profileError } = await admin
    .from('profiles')
    .update({
      role: account.role,
      full_name: account.name,
      phone: account.phone,
      email: account.email,
      verification_status: 'VERIFIED',
      account_status: 'ACTIVE',
      phone_verified_at: new Date().toISOString(),
      email_verified_at: new Date().toISOString(),
      location_id: account.ward,
      average_rating: account.rating ?? null,
      completed_transactions: account.transactions ?? 0,
    })
    .eq('id', userId);
  if (profileError) throw new Error(`profile ${account.name}: ${profileError.message}`);

  if (account.farmer) {
    const { error } = await admin
      .from('farmer_profiles')
      .upsert({ profile_id: userId, ...account.farmer }, { onConflict: 'profile_id' });
    if (error) throw new Error(`farmer_profile ${account.name}: ${error.message}`);
  }

  if (account.business) {
    const { error } = await admin
      .from('business_profiles')
      .upsert({ profile_id: userId, ...account.business }, { onConflict: 'profile_id' });
    if (error) throw new Error(`business_profile ${account.name}: ${error.message}`);
  }

  if (account.vet) {
    const { error } = await admin
      .from('vet_profiles')
      .upsert({ profile_id: userId, ...account.vet }, { onConflict: 'profile_id' });
    if (error) throw new Error(`vet_profile ${account.name}: ${error.message}`);
  }

  return userId;
}

console.log(`Seeding ${ACCOUNTS.length} presentation accounts into ${url}\n`);

for (const account of ACCOUNTS) {
  await upsertAccount(account);
}

console.log('\nVerifying roles as stored...\n');

const { data: rows, error } = await admin
  .from('profiles')
  .select('full_name, role, phone, verification_status')
  .in('phone', ACCOUNTS.map((a) => a.phone))
  .order('role');

if (error) {
  console.error('verification query failed:', error.message);
  process.exit(1);
}

for (const row of rows) {
  console.log(
    `  ${row.role.padEnd(12)} ${row.full_name.padEnd(16)} ${row.phone}  ${row.verification_status}`,
  );
}

const admins = rows.filter((r) => r.role === 'ADMIN');
if (admins.length !== 1) {
  console.error(`\nExpected exactly one ADMIN, found ${admins.length}`);
  process.exit(1);
}

console.log(`\nDone. ${rows.length} accounts ready.`);
