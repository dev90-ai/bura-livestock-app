/**
 * Apply a migration through the Supabase Management API.
 *
 *   node supabase/apply-migration.mjs <file.sql>
 *
 * `supabase db push` is the normal route. This exists because it needs the
 * database password, and the pooler rejected ours -- most likely because the
 * token and password were rotated after they sat in a synced folder. The
 * Management API takes the access token instead, which still works.
 *
 * It also records the version in `supabase_migrations.schema_migrations`, so a
 * later `db push` does not try to apply the same file twice.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { basename, dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));

const env = {};
for (const line of readFileSync(resolve(here, '..', '.env.server'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
  if (m) env[m[1]] = m[2].trim().replace(/^"(.*)"$/, '$1');
}

const file = process.argv[2];
if (!file) {
  console.error('usage: node supabase/apply-migration.mjs <file.sql>');
  process.exit(1);
}

const path = resolve(process.cwd(), file);
const sql = readFileSync(path, 'utf8');
const version = basename(path).split('_')[0];

const endpoint = `https://api.supabase.com/v1/projects/${env.SUPABASE_PROJECT_REF}/database/query`;

async function run(query) {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query }),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${response.status}: ${text.slice(0, 1500)}`);
  return text;
}

const already = await run(
  `select 1 from supabase_migrations.schema_migrations where version = '${version}'`,
);
if (already.trim() !== '[]') {
  console.log(`${version} is already recorded as applied. Nothing to do.`);
  process.exit(0);
}

console.log(`applying ${basename(path)} (${sql.length} bytes)...`);
await run(sql);

// Record it so `db push` agrees with reality once the password is fixed.
await run(
  `insert into supabase_migrations.schema_migrations (version, name)
   values ('${version}', '${basename(path).replace(/'/g, "''")}')
   on conflict (version) do nothing`,
);

console.log(`applied and recorded ${version}`);
