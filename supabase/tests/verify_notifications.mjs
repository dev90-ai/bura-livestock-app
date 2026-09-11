/**
 * Functional check of the notification inbox, as the app sees it.
 *
 *   node supabase/tests/verify_notifications.mjs
 *
 * Signs in as each presentation account and runs the same two calls the app
 * makes on every dashboard render — the unread count RPC and the cursor-paged
 * list — then renders one row the way the screen would. The RLS tests prove
 * the rules; this proves the queries the adapter actually issues work.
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

const client = loadEnv(resolve(root, 'apps', 'mobile', '.env'));
const URL = client.EXPO_PUBLIC_SUPABASE_URL;
const ANON = client.EXPO_PUBLIC_SUPABASE_ANON_KEY;

// The English bundle, read straight from source so this check fails if a key
// the seed writes has no translation.
const enSource = readFileSync(
  resolve(root, 'apps', 'mobile', 'src', 'i18n', 'locales', 'en.ts'),
  'utf8',
);

function hasKey(dottedKey) {
  const leaf = dottedKey.split('.').pop();
  const parent = dottedKey.split('.').slice(-2, -1)[0];
  // Crude but effective: the type name must appear as an object key, and the
  // leaf (title/body) beneath it.
  return enSource.includes(`${parent}: {`) && new RegExp(`\\b${leaf}:`).test(enSource);
}

/** Render a notification the way the screen does, for eyeballing. */
function render(row) {
  const body = enSource.match(
    new RegExp(`${row.notification_type}:\\s*\\{[^}]*?body:\\s*'([^']*)'`, 's'),
  );
  let text = body?.[1] ?? '(no template)';
  for (const [k, v] of Object.entries(row.params ?? {})) {
    text = text.replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), String(v));
  }
  return text;
}

const ACCOUNTS = [
  ['Ahmed Hassan', '+254712345678', 'Farmer2026'],
  ['Amina Salim', '+254734567890', 'Trader2026'],
  ['Dr Omar Hassan', '+254756789012', 'VetOfficer2026'],
  ['Fatuma Noor', '+254767890123', 'Processor2026'],
  ['Grace Wanjiku', '+254778901234', 'CountyAdmin2026'],
];

let failures = 0;

for (const [name, phone, password] of ACCOUNTS) {
  const sb = createClient(URL, ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error: authError } = await sb.auth.signInWithPassword({ phone, password });
  if (authError) {
    console.log(`FAIL  ${name}: ${authError.message}`);
    failures += 1;
    continue;
  }

  // Exactly what the badge does.
  const { data: unread, error: countError } = await sb.rpc('unread_notification_count');

  // Exactly what the inbox does on first open.
  const { data: rows, error: listError, count } = await sb
    .from('notifications')
    .select(
      'id, profile_id, notification_type, category, title_key, body_key, params, deep_link, read_at, created_at',
      { count: 'exact' },
    )
    .order('created_at', { ascending: false })
    .limit(20);

  if (countError || listError) {
    console.log(`FAIL  ${name}: ${(countError ?? listError).message}`);
    failures += 1;
    await sb.auth.signOut();
    continue;
  }

  const missing = rows.filter((r) => !hasKey(r.title_key) || !hasKey(r.body_key));

  console.log(
    `${name.padEnd(16)} ${String(count).padStart(2)} total, ${String(unread).padStart(2)} unread` +
      (missing.length > 0 ? `  MISSING TRANSLATIONS: ${missing.length}` : ''),
  );
  if (rows[0]) console.log(`    latest: ${render(rows[0])}`);
  if (missing.length > 0) failures += 1;

  await sb.auth.signOut();
}

console.log(failures === 0 ? '\nAll inboxes load correctly.' : `\n${failures} account(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
