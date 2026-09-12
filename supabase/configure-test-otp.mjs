/**
 * Allow sign-up without an SMS provider, for demonstration numbers.
 *
 *   node supabase/configure-test-otp.mjs [+2547XXXXXXXX ...]
 *
 * Phone sign-up sends a 6-digit OTP. With no SMS provider configured the whole
 * request fails with "Unable to get SMS provider", so registration is
 * impossible — which is what it was doing.
 *
 * Supabase's test-OTP map fixes that without a provider and without touching
 * the app: numbers listed here skip the SMS entirely and accept a fixed code.
 * The sign-up screen, the OTP screen and the session that follows all behave
 * exactly as they will in production.
 *
 * This is a demonstration facility, not a production one. Any number listed
 * here can be registered by anyone who knows the code, so the list should hold
 * only the numbers being demonstrated, and should be cleared before the system
 * carries real accounts. A real SMS provider replaces this entirely.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));

const env = {};
for (const line of readFileSync(resolve(here, '..', '.env.server'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
  if (m) env[m[1]] = m[2].trim().replace(/^"(.*)"$/, '$1');
}

/** The fixed code every listed number accepts. */
const CODE = '123456';

/** Numbers allowed to register without an SMS. Add more as arguments. */
const DEFAULT_NUMBERS = [
  '+254794935317',
  // Spare slots for a live demonstration, so an examiner can register too.
  '+254700000001',
  '+254700000002',
  '+254700000003',
];

const numbers = (process.argv.length > 2 ? process.argv.slice(2) : DEFAULT_NUMBERS).map((n) => {
  const digits = n.replace(/[^\d]/g, '').replace(/^0/, '254');
  return digits.startsWith('254') ? digits : `254${digits}`;
});

const endpoint = `https://api.supabase.com/v1/projects/${env.SUPABASE_PROJECT_REF}/config/auth`;

async function patch(body) {
  const response = await fetch(endpoint, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${response.status}: ${text.slice(0, 600)}`);
  return JSON.parse(text);
}

// Comma-separated <phone>=<code>, E.164 without the leading '+'.
const mapping = numbers.map((n) => `${n}=${CODE}`).join(',');

// Far enough out that it cannot expire mid-presentation.
const validUntil = new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString();

const result = await patch({
  sms_test_otp: mapping,
  sms_test_otp_valid_until: validUntil,
});

console.log('sms_test_otp          :', result.sms_test_otp);
console.log('valid until           :', result.sms_test_otp_valid_until);
console.log('external_phone_enabled:', result.external_phone_enabled);
console.log('');
console.log(`Registration code for every number above: ${CODE}`);
