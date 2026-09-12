/**
 * Make email confirmation work with a six-digit code.
 *
 *   node supabase/configure-email-confirmation.mjs
 *
 * Sign-up is by phone, so the email address a user types has to be added to
 * their account afterwards. Supabase holds a newly added address in
 * `new_email` until its owner confirms it, and password reset looks accounts
 * up by the confirmed address — so without this step, a user who registers in
 * the app can never reset their password.
 *
 * Confirming is the proof of ownership: only the person who can read the inbox
 * can produce the code. That is exactly why it is worth keeping rather than
 * skipping.
 *
 * Two settings:
 *
 *   mailer_secure_email_change_enabled = false
 *       Otherwise Supabase wants the change confirmed from BOTH the old and
 *       the new address. These accounts have no old address, so requiring one
 *       would make the change impossible to complete.
 *
 *   the email-change template
 *       Rewritten to a code, matching the reset email. A link would have to
 *       open a browser and find its way back into the app.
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

const SUBJECT = 'Confirm your email for Bura Livestock';

const BODY = `<div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1B2A24;max-width:520px;padding:8px">
  <p style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#5A6B63;margin:0 0 6px">
    Tana River County &middot; Bura Livestock
  </p>
  <h2 style="color:#14663F;margin:0 0 14px;font-size:20px">Confirm your email address</h2>

  <p style="margin:0 0 4px">Enter this code in the app to confirm this address:</p>

  <p style="font-size:34px;font-weight:700;letter-spacing:10px;color:#14663F;margin:18px 0;font-family:Consolas,monospace">{{ .Token }}</p>

  <p style="margin:0 0 8px;color:#5A6B63;font-size:13px">
    Confirming lets you reset your password by email if you ever forget it.
  </p>
  <p style="margin:0;color:#5A6B63;font-size:13px">
    If you did not create a Bura Livestock account, ignore this email.
  </p>
</div>`;

const endpoint = `https://api.supabase.com/v1/projects/${env.SUPABASE_PROJECT_REF}/config/auth`;

async function patch(body, label) {
  const response = await fetch(endpoint, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) {
    console.error(`${label} FAILED — ${response.status}: ${text.slice(0, 400)}`);
    process.exit(1);
  }
  console.log(`${label} OK`);
  return JSON.parse(text);
}

const result = await patch(
  {
    // One confirmation, sent to the address being added.
    mailer_secure_email_change_enabled: false,
    // An address is confirmed because its owner proved they read the inbox,
    // never merely because someone typed it.
    mailer_autoconfirm: false,
    mailer_otp_length: 6,
    mailer_subjects_email_change: SUBJECT,
    mailer_templates_email_change_content: BODY,
  },
  'email confirmation by code',
);

console.log('');
console.log('secure double-confirm :', result.mailer_secure_email_change_enabled);
console.log('auto-confirm          :', result.mailer_autoconfirm);
console.log('code length           :', result.mailer_otp_length);
console.log('subject               :', result.mailer_subjects_email_change);
console.log(
  'template sends        :',
  String(result.mailer_templates_email_change_content).includes('{{ .Token }}')
    ? 'a 6-digit CODE'
    : 'a LINK — wrong',
);
