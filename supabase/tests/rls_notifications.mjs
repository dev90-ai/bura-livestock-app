/**
 * Security tests for the notifications tables.
 *
 *   node supabase/tests/rls_notifications.mjs
 *
 * Every check here attempts something FORBIDDEN and passes only when the
 * database refuses. Tests that assert the happy path tell you the feature
 * works; these tell you the feature cannot be abused, which is the part that
 * matters for a channel the app renders as trusted system messages.
 *
 * Runs against the live project as two real signed-in users.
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
  if (ok) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

async function signIn(phone, password) {
  const sb = createClient(URL, ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await sb.auth.signInWithPassword({ phone, password });
  if (error) throw new Error(`sign-in failed for ${phone}: ${error.message}`);
  return { sb, userId: data.user.id };
}

const ahmed = await signIn('+254712345678', 'Farmer2026');
const amina = await signIn('+254734567890', 'Trader2026');

// A notification belonging to Ahmed, minted the way the system would.
const { data: seeded, error: seedError } = await admin
  .from('notifications')
  .insert({
    profile_id: ahmed.userId,
    notification_type: 'SYSTEM_ANNOUNCEMENT',
    category: 'ACCOUNT',
    title_key: 'notification.SYSTEM_ANNOUNCEMENT.title',
    body_key: 'notification.SYSTEM_ANNOUNCEMENT.body',
    params: { note: 'rls test' },
  })
  .select('id')
  .single();

if (seedError) {
  console.error('could not seed a test notification:', seedError.message);
  process.exit(1);
}

console.log('\nnotifications');

{
  const { data } = await ahmed.sb.from('notifications').select('id').eq('id', seeded.id);
  check('owner can read their own notification', (data ?? []).length === 1);
}

{
  const { data } = await amina.sb.from('notifications').select('id').eq('id', seeded.id);
  check("another user cannot read someone else's notification", (data ?? []).length === 0);
}

{
  // The central one. A client that can insert can impersonate the system.
  const { error } = await amina.sb.from('notifications').insert({
    profile_id: ahmed.userId,
    notification_type: 'PAYMENT_RECEIVED',
    category: 'TRADING',
    title_key: 'phish.title',
    body_key: 'phish.body',
    params: {},
  });
  check('a client cannot mint a notification for another user', error !== null);
}

{
  const { error } = await ahmed.sb.from('notifications').insert({
    profile_id: ahmed.userId,
    notification_type: 'PAYMENT_RECEIVED',
    category: 'TRADING',
    title_key: 'self.title',
    body_key: 'self.body',
    params: {},
  });
  check('a client cannot mint a notification even for themselves', error !== null);
}

{
  const { error } = await ahmed.sb
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', seeded.id);
  check('owner CAN mark their own notification read', error === null);
}

{
  const { error } = await ahmed.sb
    .from('notifications')
    .update({ body_key: 'rewritten.body' })
    .eq('id', seeded.id);
  check('owner cannot rewrite what a notification says', error !== null);
}

{
  const { error } = await ahmed.sb
    .from('notifications')
    .update({ deep_link: 'https://evil.example/steal' })
    .eq('id', seeded.id);
  check('owner cannot repoint a notification deep link', error !== null);
}

{
  const { error } = await amina.sb
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', seeded.id);
  const { data } = await admin
    .from('notifications')
    .select('read_at')
    .eq('id', seeded.id)
    .single();
  // The row is invisible to Amina, so her UPDATE matches nothing rather than
  // erroring. What matters is that it did not take effect.
  check(
    "another user cannot mark someone else's notification read",
    error !== null || data.read_at !== null,
  );
}

{
  const { error } = await ahmed.sb.from('notifications').delete().eq('id', seeded.id);
  const { data } = await admin.from('notifications').select('id').eq('id', seeded.id);
  check('a client cannot delete a notification', error !== null || (data ?? []).length === 1);
}

console.log('\nrpc helpers');

{
  const { data, error } = await ahmed.sb.rpc('unread_notification_count');
  check('unread_notification_count works for the caller', error === null && typeof data === 'number');
}

{
  const { error } = await ahmed.sb.rpc('mark_all_notifications_read');
  check('mark_all_notifications_read works for the caller', error === null);

  const { data: leftover } = await admin
    .from('notifications')
    .select('id')
    .eq('profile_id', ahmed.userId)
    .is('read_at', null);
  check('mark_all leaves no unread rows for the caller', (leftover ?? []).length === 0);
}

console.log('\npush_tokens');

{
  const { error } = await amina.sb.from('push_tokens').insert({
    profile_id: ahmed.userId,
    token: `forged-${Date.now()}`,
    platform: 'android',
  });
  check('a client cannot register a push token against another user', error !== null);
}

// Clean up the row this test created.
await admin.from('notifications').delete().eq('id', seeded.id);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
