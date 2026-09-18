/**
 * Put the Daraja credentials into Vault.
 *
 *   node supabase/configure-mpesa.mjs
 *
 * Reads DARAJA_* from `.env.server` and stores them encrypted in the database.
 * Run from a machine that holds the database password, never from the app.
 *
 * It goes over the direct database connection rather than through an RPC, on
 * purpose: an RPC that writes a secret is an RPC that exists on the public API
 * surface, and there is no reason for one. Nothing outside this script ever
 * needs to write a Daraja credential.
 *
 * Deliberately a script rather than an admin screen, too. The consumer secret
 * and the passkey can move money; typing them into a handset puts them in a
 * keyboard's autocomplete history, in a screenshot, and in the hands of
 * whoever picks the phone up. They belong on an operator's machine.
 *
 * To get sandbox credentials: developer.safaricom.co.ke -> create an app ->
 * Lipa Na M-Pesa Sandbox. Shortcode 174379 and its passkey are published in
 * Safaricom's own documentation; the consumer key and secret are yours.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import pg from 'pg';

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

const key = server.DARAJA_CONSUMER_KEY;
const secret = server.DARAJA_CONSUMER_SECRET;
const passkey = server.DARAJA_PASSKEY;

if (!key || !secret || !passkey) {
  console.error(
    'Missing Daraja credentials in .env.server.\n\n' +
      'Set these three, then run this again:\n' +
      '  DARAJA_CONSUMER_KEY="..."\n' +
      '  DARAJA_CONSUMER_SECRET="..."\n' +
      '  DARAJA_PASSKEY="..."\n\n' +
      'For the sandbox, get the key and secret from developer.safaricom.co.ke\n' +
      '(create an app, then Lipa Na M-Pesa Sandbox). The sandbox passkey and\n' +
      'shortcode 174379 are published in Safaricom documentation.',
  );
  process.exit(1);
}

if (!server.SUPABASE_DB_URL) {
  console.error('SUPABASE_DB_URL is not set in .env.server.');
  process.exit(1);
}

const environment = server.DARAJA_ENVIRONMENT === 'production' ? 'production' : 'sandbox';
const shortcode = server.DARAJA_SHORTCODE || '174379';
// Daraja requires a callback URL even when nothing listens there. Confirmation
// is obtained by polling mpesa_check_payment, so this is a formality.
const callbackUrl = server.DARAJA_CALLBACK_URL || 'https://example.invalid/mpesa';

const client = new pg.Client({
  connectionString: server.SUPABASE_DB_URL,
  ssl: { rejectUnauthorized: false },
});

await client.connect();

try {
  await client.query('begin');

  for (const [name, value, description] of [
    ['daraja_consumer_key', key, 'Daraja consumer key'],
    ['daraja_consumer_secret', secret, 'Daraja consumer secret'],
    ['daraja_passkey', passkey, 'Daraja Lipa na M-Pesa passkey'],
  ]) {
    // create_secret refuses a duplicate name, so replace rather than add.
    await client.query('delete from vault.secrets where name = $1', [name]);
    await client.query('select vault.create_secret($1, $2, $3)', [value, name, description]);
    console.log(`stored ${name}`);
  }

  await client.query(
    `update mpesa_config
        set environment = $1, shortcode = $2, callback_url = $3, updated_at = now()
      where id`,
    [environment, shortcode, callbackUrl],
  );

  await client.query('commit');
} catch (error) {
  await client.query('rollback');
  console.error(`Failed: ${error.message}`);
  await client.end();
  process.exit(1);
}

// Prove the credentials work before claiming they do: ask Daraja for a token
// through the same path the app will use.
const { rows } = await client.query('select mpesa_access_token() is not null as ok').catch(
  (error) => ({ rows: [{ ok: false, error: error.message }] }),
);

await client.end();

console.log(`\nM-Pesa is configured for ${environment}, shortcode ${shortcode}.`);

if (rows[0]?.ok === true) {
  console.log('Safaricom accepted the credentials.');
} else {
  console.log(
    'Stored, but Safaricom did not accept them. Check the consumer key and\n' +
      'secret, and that the app on developer.safaricom.co.ke has Lipa Na\n' +
      'M-Pesa enabled.',
  );
}

console.log('\nNothing here reaches the app: the secrets stay in Vault and the');
console.log('call to Safaricom is made by the database.');
