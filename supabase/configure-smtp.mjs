/**
 * Configure email delivery and the password-reset code template.
 *
 *   node supabase/configure-smtp.mjs
 *
 * Two things depend on custom SMTP, and neither is optional:
 *
 * 1. Delivery. Supabase's built-in email service only sends to addresses on
 *    the project's own team and is rate limited to a couple of messages an
 *    hour. Real users never receive anything through it.
 *
 * 2. The template. Free projects using the default provider cannot edit email
 *    templates at all, so the reset email stays a magic link. A link has to
 *    open a browser and find its way back into the app, which on Android — and
 *    especially from inside Gmail's in-app browser — is where reset flows go to
 *    die. A six-digit code the user reads and types has no such journey, and
 *    works when the email arrives on a different device entirely.
 *
 * Gmail app passwords are displayed in groups of four. The spaces are
 * presentation, not part of the secret, and SMTP authentication fails if they
 * are sent.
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

const password = (env.SMTP_GMAIL_APP_PASSWORD ?? '').replace(/\s+/g, '');
const address = env.SMTP_GMAIL_ADDRESS ?? '';

if (password.length !== 16) {
  console.error(
    `Gmail app passwords are 16 characters once spaces are removed; got ${password.length}.`,
  );
  process.exit(1);
}
if (address === '') {
  console.error('SMTP_GMAIL_ADDRESS is empty.');
  process.exit(1);
}

const RECOVERY_SUBJECT = 'Your Bura Livestock reset code';

const RECOVERY_BODY = `<div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1B2A24;max-width:520px;padding:8px">
  <p style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#5A6B63;margin:0 0 6px">
    Tana River County &middot; Bura Livestock
  </p>
  <h2 style="color:#14663F;margin:0 0 14px;font-size:20px">Reset your password</h2>

  <p style="margin:0 0 4px">Enter this code in the app to choose a new password:</p>

  <p style="font-size:34px;font-weight:700;letter-spacing:10px;color:#14663F;margin:18px 0;font-family:Consolas,monospace">{{ .Token }}</p>

  <p style="margin:0 0 8px;color:#5A6B63;font-size:13px">
    The code expires in one hour and can be used once.
  </p>
  <p style="margin:0;color:#5A6B63;font-size:13px">
    If you did not ask to reset your password, ignore this email &mdash; nothing has changed.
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

// SMTP first: the template edit is rejected until a custom provider exists.
await patch(
  {
    smtp_host: env.SMTP_HOST || 'smtp.gmail.com',
    // The API wants this as a string, despite being a port number.
    smtp_port: String(env.SMTP_PORT || 587),
    smtp_user: address,
    smtp_pass: password,
    smtp_admin_email: address,
    smtp_sender_name: env.SMTP_SENDER_NAME || 'Bura Livestock',
    // Gmail will throttle a burst; one per minute is well inside its limits.
    smtp_max_frequency: 60,
  },
  'custom SMTP          ',
);

const result = await patch(
  {
    mailer_otp_length: 6,
    mailer_subjects_recovery: RECOVERY_SUBJECT,
    mailer_templates_recovery_content: RECOVERY_BODY,
  },
  'six-digit reset email',
);

console.log('');
console.log('sender          :', result.smtp_admin_email, `(${result.smtp_sender_name})`);
console.log('host            :', `${result.smtp_host}:${result.smtp_port}`);
console.log('code length     :', result.mailer_otp_length);
console.log('subject         :', result.mailer_subjects_recovery);
console.log(
  'template sends  :',
  String(result.mailer_templates_recovery_content).includes('{{ .Token }}')
    ? 'a 6-digit CODE'
    : 'a LINK — wrong',
);
