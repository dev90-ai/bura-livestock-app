/**
 * Prove the register is empty and the people are not.
 *
 *   node supabase/verify-empty.mjs
 *
 * Counts every table that holds livestock data, then counts what must survive:
 * the accounts, and the reference data an account needs to register an animal
 * at all. An "empty" project that also lost its species list is not empty, it
 * is broken.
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

const MUST_BE_EMPTY = [
  'animals',
  'animal_photos',
  'health_records',
  'traceability_events',
  'offers',
  'transactions',
  'payments',
  'processing_records',
  'meat_batches',
  'notifications',
];

const MUST_SURVIVE = ['profiles', 'species', 'breeds', 'locations'];

let failed = 0;

console.log('\nthe register\n');
for (const table of MUST_BE_EMPTY) {
  const { count, error } = await admin.from(table).select('id', { count: 'exact', head: true });
  if (error) {
    console.log(`  FAIL  ${table} — ${error.message}`);
    failed += 1;
    continue;
  }
  const ok = count === 0;
  if (!ok) failed += 1;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${table.padEnd(20)} ${count} rows`);
}

console.log('\nwhat had to survive\n');
for (const table of MUST_SURVIVE) {
  const { count, error } = await admin.from(table).select('id', { count: 'exact', head: true });
  if (error) {
    console.log(`  FAIL  ${table} — ${error.message}`);
    failed += 1;
    continue;
  }
  const ok = (count ?? 0) > 0;
  if (!ok) failed += 1;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${table.padEnd(20)} ${count} rows`);
}

const { data: people } = await admin.from('profiles').select('role, full_name, account_status');
const byRole = {};
for (const p of people ?? []) byRole[p.role] = (byRole[p.role] ?? 0) + 1;

console.log('\nthe accounts that remain\n');
for (const [role, n] of Object.entries(byRole).sort()) {
  console.log(`     ${role.padEnd(14)} ${n}`);
}

const active = (people ?? []).filter((p) => p.account_status === 'ACTIVE').length;
console.log(`\n     ${people?.length ?? 0} accounts, ${active} active`);

console.log(`\n${failed === 0 ? 'The register is empty and every account is intact.' : `${failed} checks failed.`}\n`);
process.exit(failed === 0 ? 0 : 1);
