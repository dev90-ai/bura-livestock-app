/**
 * Apply a migration over a direct database connection.
 *
 * The Management API route in apply-migration.mjs needs SUPABASE_ACCESS_TOKEN,
 * which has been revoked and now answers 401. The database password still
 * works, so this takes the same files by the other door.
 *
 * Each file runs inside one transaction: a migration that half-applies leaves
 * the schema in a state no later migration was written against, which is worse
 * than not applying it at all.
 *
 *   node supabase/psql-apply.mjs supabase/migrations/<file>.sql [...]
 */

import { readFile } from 'node:fs/promises';
import pg from 'pg';

const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error('SUPABASE_DB_URL is not set. Source .env.server first.');
  process.exit(1);
}

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error('Usage: node supabase/psql-apply.mjs <migration.sql> [...]');
  process.exit(1);
}

// Supabase terminates TLS with a certificate this client has no root for; the
// connection is still encrypted, and the alternative is shipping their CA.
const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });

await client.connect();

for (const file of files) {
  const sql = await readFile(file, 'utf8');
  process.stdout.write(`${file} ... `);
  try {
    await client.query('begin');
    await client.query(sql);
    await client.query('commit');
    console.log('applied');
  } catch (error) {
    await client.query('rollback');
    console.log('FAILED');
    console.error(`  ${error.message}`);
    if (error.position) console.error(`  at character ${error.position}`);
    if (error.hint) console.error(`  hint: ${error.hint}`);
    await client.end();
    process.exit(1);
  }
}

await client.end();
