/**
 * Reproduce what the sign-up screen does, and print the real error.
 *
 *   node supabase/tests/diagnose_signup.mjs
 *
 * The app collapses backend failures into "Service unavailable", which is
 * correct for a user and useless for a developer. This issues the identical
 * call with the same anon key and prints the status and message verbatim.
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
const sb = createClient(client.EXPO_PUBLIC_SUPABASE_URL, client.EXPO_PUBLIC_SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// A number that is not already registered, so the failure is the real one
// rather than a duplicate.
const phone = `+2547${Math.floor(10_000_000 + Math.random() * 89_999_999)}`;

console.log(`attempting phone sign-up as ${phone}`);

const { data, error } = await sb.auth.signUp({
  phone,
  password: 'TestAccount2026',
  options: {
    data: {
      role: 'TRADER',
      full_name: 'Diagnostic Account',
      phone,
      preferred_language: 'en',
    },
  },
});

if (error) {
  console.log('\nFAILED');
  console.log('  status  :', error.status);
  console.log('  code    :', error.code);
  console.log('  message :', error.message);
} else {
  console.log('\nSUCCEEDED');
  console.log('  user    :', data.user?.id);
  console.log('  session :', data.session === null ? 'none (awaiting confirmation)' : 'issued');
}
