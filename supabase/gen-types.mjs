/**
 * Regenerate `packages/core/src/database/generated.ts` from the live schema.
 *
 *   node supabase/gen-types.mjs
 *
 * `supabase gen types typescript` is the normal route, but it wants the
 * database password and the pooler rejects ours. The Management API serves the
 * same generated file and authenticates with the access token.
 *
 * Never hand-edit the output: `schema-parity.test.ts` compares it against the
 * TypeScript enums, and the whole value of the file is that it mirrors the
 * database rather than someone's memory of it.
 */

import { writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');

const env = {};
for (const line of readFileSync(resolve(root, '.env.server'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
  if (m) env[m[1]] = m[2].trim().replace(/^"(.*)"$/, '$1');
}

const url = `https://api.supabase.com/v1/projects/${env.SUPABASE_PROJECT_REF}/types/typescript?included_schemas=public`;

const response = await fetch(url, {
  headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}` },
});

if (!response.ok) {
  console.error(`${response.status}: ${(await response.text()).slice(0, 800)}`);
  process.exit(1);
}

const body = await response.json();
const types = typeof body === 'string' ? body : body.types;

if (typeof types !== 'string' || types.length < 500) {
  console.error('unexpected response shape:', JSON.stringify(body).slice(0, 400));
  process.exit(1);
}

const target = resolve(root, 'packages', 'core', 'src', 'database', 'generated.ts');
writeFileSync(target, types, 'utf8');

const tables = [...types.matchAll(/^      (\w+): \{$/gm)].map((m) => m[1]);
console.log(`wrote ${types.length} bytes to ${target}`);
console.log(`tables/views seen: ${[...new Set(tables)].join(', ')}`);
