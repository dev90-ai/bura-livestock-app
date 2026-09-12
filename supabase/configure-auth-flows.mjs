/**
 * Configure the two auth flows the app relies on.
 *
 *   node supabase/configure-auth-flows.mjs
 *
 * 1. Phone sign-up completes without an SMS step. With no SMS provider there
 *    is no way to deliver a code, so requiring one makes registration
 *    impossible. `sms_autoconfirm` confirms the number at sign-up and returns a
 *    session immediately — the app then routes straight to the user's role.
 *
 * 2. Password reset sends a six-digit code by email rather than a magic link.
 *    A link has to survive being opened in a different browser and coming back
 *    to the app; a code the user reads and types does not. The recovery
 *    template is rewritten to show `{{ .Token }}`, and the token length is set
 *    to six so it matches the six boxes on the screen.
 *
 * Delivery still depends on SMTP. Supabase's built-in email service is rate
 * limited and will only send to addresses on the project's own team, so real
 * users need custom SMTP credentials configured separately.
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

const RECOVERY_SUBJECT = 'Your Bura Livestock reset code';

const RECOVERY_BODY = `<div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1B2A24;max-width:520px">
  <p style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#5A6B63;margin:0 0 6px">
    Tana River County &middot; Bura Livestock
  </p>
  <h2 style="color:#14663F;margin:0 0 14px;font-size:20px">Reset your password</h2>

  <p style="margin:0 0 8px">Enter this code in the app to choose a new password:</p>

  <p style="font-size:32px;font-weight:700;letter-spacing:8px;color:#14663F;margin:16px 0;font-family:Consolas,monospace">
    {{ .Token }}
  </p>

  <p style="margin:0 0 8px;color:#5A6B63;font-size:13px">
    The code expires in one hour and can be used once.
  </p>
  <p style="margin:0;color:#5A6B63;font-size:13px">
    If you did not ask to reset your password, ignore this email — nothing has changed.
  </p>
</div>`;

const endpoint = `https://api.supabase.com/v1/projects/${env.SUPABASE_PROJECT_REF}/config/auth`;

const response = await fetch(endpoint, {
  method: 'PATCH',
  headers: {
    Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    // Registration completes without an SMS round trip.
    sms_autoconfirm: true,
    // Six digits, to match the six boxes the app renders.
    mailer_otp_length: 6,
    mailer_subjects_recovery: RECOVERY_SUBJECT,
    mailer_templates_recovery_content: RECOVERY_BODY,
  }),
});

const text = await response.text();
if (!response.ok) {
  console.error(`${response.status}: ${text.slice(0, 800)}`);
  process.exit(1);
}

const result = JSON.parse(text);
console.log('sms_autoconfirm    :', result.sms_autoconfirm);
console.log('mailer_otp_length  :', result.mailer_otp_length);
console.log('recovery subject   :', result.mailer_subjects_recovery);
console.log(
  'recovery body has a code placeholder:',
  String(result.mailer_templates_recovery_content).includes('{{ .Token }}'),
);
console.log('custom SMTP configured:', result.smtp_host === null ? 'NO — see note below' : result.smtp_host);
