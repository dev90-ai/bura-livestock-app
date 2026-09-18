/**
 * Empty the county register, leaving the five accounts in place.
 *
 *   node supabase/reset-data.mjs
 *
 * The client asked for an app with no data in it -- they enter their own
 * livestock. The test suites necessarily create animals, sales and carcasses
 * against the live project, so this exists to put it back to empty afterwards,
 * and to be run before a release build.
 *
 * Order matters: the foreign keys out of `transactions` and `meat_batches` are
 * ON DELETE RESTRICT on purpose, because a completed sale should not vanish
 * because somebody deleted an animal. That protection has to be unwound
 * deliberately, from the leaves inwards.
 *
 * It does NOT touch profiles, reference data, or anything in auth.
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');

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

const admin = createClient(
  client.EXPO_PUBLIC_SUPABASE_URL,
  server.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

// Leaves first, spine last.
const order = [
  'meat_batches',
  'processing_records',
  'transactions',
  'offers',
  'traceability_events',
  'health_records',
  'animal_photos',
  'animals',
  'notifications',
];

for (const table of order) {
  // A delete needs a filter; every row has an id, and none of them is the nil
  // UUID, so this matches everything without naming anything.
  const { error, count } = await admin
    .from(table)
    .delete({ count: 'exact' })
    .neq('id', '00000000-0000-0000-0000-000000000000');

  if (error) {
    console.error(`${table}: ${error.message}`);
    process.exit(1);
  }
  console.log(`${table}: ${count ?? 0} removed`);
}

console.log('\nThe register is empty. The five accounts and the reference data are untouched.');
