/**
 * Authentication validation.
 *
 * These schemas are shared: the app validates with them for immediate feedback,
 * and the Edge Function validates with the same schema on arrival. The server
 * copy is authoritative -- client validation is a convenience, never a control
 * (brief 13).
 */

import { z } from 'zod';
import { Language, UserRole } from '../domain/enums';

/* ------------------------------------------------------------------ *
 * Primitives
 * ------------------------------------------------------------------ */

/**
 * Kenyan mobile number in E.164.
 *
 * Safaricom, Airtel and Telkom mobile prefixes are 7xx and 11x, so the national
 * significant number is nine digits beginning 7 or 1. Accepts the forms people
 * actually type -- `0712...`, `254712...`, `+254 712 345 678` -- and normalises.
 */
export const phoneSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s()-]/g, ''))
  .refine((value) => /^(?:\+254|254|0)[71]\d{8}$/.test(value), {
    message: 'Enter a valid Kenyan phone number, for example 0712 345 678',
  })
  .transform((value) => {
    const digits = value.replace(/^\+?254|^0/, '');
    return `+254${digits}`;
  });

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ message: 'Enter a valid email address' }));

/**
 * Kenyan national ID: seven or eight digits.
 *
 * Visible only to its owner and to administrators; it is never returned to a
 * counterparty or exposed through a scan.
 */
export const nationalIdSchema = z
  .string()
  .trim()
  .regex(/^\d{7,8}$/, 'A national ID number is 7 or 8 digits');

/** KRA PIN: letter, nine digits, letter -- for example `A012345678Z`. */
export const kraPinSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]\d{9}[A-Z]$/, 'Enter a valid KRA PIN, for example A012345678Z');

/**
 * A small deny-list of passwords that pass the character rules but are trivial
 * to guess. The real check is server-side against a full common-password list
 * (brief 4); this only spares the user a round trip for the obvious cases.
 */
const COMMON_PASSWORDS: ReadonlySet<string> = new Set([
  'password1',
  'password123',
  'passw0rd',
  'qwerty123',
  'welcome1',
  'welcome123',
  'abc12345',
  'admin123',
  'iloveyou1',
  'football1',
  'kenya123',
  'nairobi1',
  '12345678',
  '123456789',
]);

export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(72, 'That password is too long')
  .regex(/[a-z]/, 'Include a lower-case letter')
  .regex(/[A-Z]/, 'Include an upper-case letter')
  .regex(/\d/, 'Include a number')
  .refine((value) => !COMMON_PASSWORDS.has(value.toLowerCase()), {
    message: 'That password is too easy to guess',
  });

/** Six-digit one-time code. */
export const otpSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'Enter the 6-digit code');

export const fullNameSchema = z
  .string()
  .trim()
  .min(3, 'Enter your full name')
  .max(120, 'That name is too long')
  .refine((value) => value.includes(' '), {
    message: 'Enter both your first and last name',
  });

/* ------------------------------------------------------------------ *
 * Forms
 * ------------------------------------------------------------------ */

/**
 * The four roles a person may create for themselves.
 *
 * ADMIN is absent by construction: those accounts are provisioned internally,
 * so a crafted request naming ADMIN fails validation before it reaches any
 * handler.
 */
export const signUpRoleSchema = z.enum([
  UserRole.FARMER,
  UserRole.TRADER,
  UserRole.VET_OFFICER,
  UserRole.PROCESSOR,
]);

export const loginSchema = z.object({
  /** Phone or email -- phone is primary, since many farmers have no email. */
  identifier: z.string().trim().min(1, 'Enter your phone number or email'),
  password: z.string().min(1, 'Enter your password'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const signUpSchema = z
  .object({
    role: signUpRoleSchema,
    fullName: fullNameSchema,
    phone: phoneSchema,
    email: emailSchema.optional().or(z.literal('')),
    password: passwordSchema,
    confirmPassword: z.string(),
    preferredLanguage: z.enum([Language.EN, Language.SW]),
    // `boolean().refine` rather than `literal(true)`: literal narrows the
    // inferred type to `true`, which makes an unchecked default box fail to
    // typecheck and forces a cast at every call site.
    acceptedTerms: z.boolean().refine((value) => value, {
      message: 'You must accept the terms to continue',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
  // Everyone except farmers is a business or professional account, and the
  // county corresponds with them by email during verification.
  .refine(
    (data) => data.role === UserRole.FARMER || (data.email ?? '') !== '',
    {
      message: 'An email address is required for this account type',
      path: ['email'],
    },
  );
export type SignUpInput = z.infer<typeof signUpSchema>;

export const verifyOtpSchema = z.object({
  code: otpSchema,
});
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;

/**
 * Password reset is by email only.
 *
 * A reset code has to reach the person, and the only channel that does so
 * without a per-message cost is email. Accepting a phone number here would
 * offer a route that silently goes nowhere.
 */
export const requestResetSchema = z.object({
  identifier: emailSchema,
});
export type RequestResetInput = z.infer<typeof requestResetSchema>;

export const confirmResetSchema = z
  .object({
    code: otpSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });
export type ConfirmResetInput = z.infer<typeof confirmResetSchema>;

/* ------------------------------------------------------------------ *
 * Password strength
 * ------------------------------------------------------------------ */

export const PasswordStrength = {
  WEAK: 'WEAK',
  FAIR: 'FAIR',
  GOOD: 'GOOD',
  STRONG: 'STRONG',
} as const;
export type PasswordStrength = (typeof PasswordStrength)[keyof typeof PasswordStrength];

/**
 * Score a password for the live strength meter (brief 4).
 *
 * Presentation only -- `passwordSchema` decides what is actually accepted. The
 * meter exists to nudge, not to gate.
 */
export function scorePassword(password: string): PasswordStrength {
  if (password.length === 0) return PasswordStrength.WEAK;
  if (COMMON_PASSWORDS.has(password.toLowerCase())) return PasswordStrength.WEAK;

  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (password.length >= 16) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  // A long string of one repeated character scores well on length alone.
  if (new Set(password).size < password.length / 2) score -= 2;

  if (score <= 2) return PasswordStrength.WEAK;
  if (score <= 3) return PasswordStrength.FAIR;
  if (score <= 5) return PasswordStrength.GOOD;
  return PasswordStrength.STRONG;
}

/** Normalise a login identifier into either a phone or an email. */
export function classifyIdentifier(
  identifier: string,
): { kind: 'phone'; value: string } | { kind: 'email'; value: string } | null {
  const phone = phoneSchema.safeParse(identifier);
  if (phone.success) return { kind: 'phone', value: phone.data };

  const email = emailSchema.safeParse(identifier);
  if (email.success) return { kind: 'email', value: email.data };

  return null;
}
