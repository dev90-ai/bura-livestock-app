/**
 * Typed, validated environment configuration.
 *
 * Expo inlines every `EXPO_PUBLIC_*` variable into the bundle at build time,
 * which has two consequences this module is built around:
 *
 * 1. `process.env.EXPO_PUBLIC_X` must be written out in full. The bundler does
 *    a literal text substitution, so a computed lookup like
 *    `process.env[key]` is replaced with nothing and silently yields
 *    undefined. Every read below is therefore spelled out.
 *
 * 2. Anything here ships to every device. Only publishable values belong in
 *    this file — see `.env.example`. Privileged values live in the server
 *    environment and are unreachable from app code by construction, because
 *    they carry no `EXPO_PUBLIC_` prefix.
 *
 * Validation runs once at import. A misconfigured build fails immediately with
 * a message naming the variable, rather than surfacing later as a confusing
 * network error against an empty URL.
 */

import { z } from 'zod';

/** Which backend implementation the API client should construct. */
export const ApiAdapterKind = {
  MOCK: 'mock',
  SUPABASE: 'supabase',
} as const;
export type ApiAdapterKind = (typeof ApiAdapterKind)[keyof typeof ApiAdapterKind];

export const AppEnvironment = {
  DEVELOPMENT: 'development',
  STAGING: 'staging',
  PRODUCTION: 'production',
} as const;
export type AppEnvironment = (typeof AppEnvironment)[keyof typeof AppEnvironment];

const schema = z
  .object({
    apiAdapter: z
      .enum([ApiAdapterKind.MOCK, ApiAdapterKind.SUPABASE])
      .default(ApiAdapterKind.MOCK),

    appEnv: z
      .enum([
        AppEnvironment.DEVELOPMENT,
        AppEnvironment.STAGING,
        AppEnvironment.PRODUCTION,
      ])
      .default(AppEnvironment.DEVELOPMENT),

    supabaseUrl: z.string().trim().default(''),
    supabaseAnonKey: z.string().trim().default(''),

    traceBaseUrl: z
      .string()
      .trim()
      .default('https://trace.tanariver.go.ke')
      .refine((v) => v.startsWith('https://'), {
        message: 'EXPO_PUBLIC_TRACE_BASE_URL must be https',
      }),

    sentryDsn: z.string().trim().default(''),
  })
  // The Supabase adapter is useless without both values, and failing here is
  // far clearer than a stream of requests to an empty host.
  .refine((env) => env.apiAdapter !== ApiAdapterKind.SUPABASE || env.supabaseUrl !== '', {
    message:
      'EXPO_PUBLIC_SUPABASE_URL is required when EXPO_PUBLIC_API_ADAPTER is "supabase"',
    path: ['supabaseUrl'],
  })
  .refine((env) => env.apiAdapter !== ApiAdapterKind.SUPABASE || env.supabaseAnonKey !== '', {
    message:
      'EXPO_PUBLIC_SUPABASE_ANON_KEY is required when EXPO_PUBLIC_API_ADAPTER is "supabase"',
    path: ['supabaseAnonKey'],
  })
  /**
   * Guard against the single most damaging configuration mistake in this
   * project: pasting the service-role key where the anon key belongs.
   *
   * That key bypasses Row Level Security on every table, and once inlined into
   * a bundle it is public. A Supabase JWT carries its role in the payload, so
   * a cheap decode catches it before the app ever starts.
   */
  .refine((env) => !looksLikeServiceRoleKey(env.supabaseAnonKey), {
    message:
      'EXPO_PUBLIC_SUPABASE_ANON_KEY appears to be a SERVICE ROLE key. That key ' +
      'bypasses Row Level Security and must never ship in an app bundle. Use the ' +
      'anon key here and keep the service-role key in the server environment.',
    path: ['supabaseAnonKey'],
  });

/** Decode a Supabase JWT far enough to read its `role` claim. */
function looksLikeServiceRoleKey(key: string): boolean {
  if (key === '') return false;

  const payload = key.split('.')[1];
  if (payload === undefined) return false;

  try {
    // Base64url -> base64, then decode. `atob` exists in the Hermes runtime.
    const normalised = payload.replace(/-/g, '+').replace(/_/g, '/');
    const decoded = JSON.parse(
      globalThis.atob(normalised.padEnd(Math.ceil(normalised.length / 4) * 4, '=')),
    ) as { role?: unknown };
    return decoded.role === 'service_role';
  } catch {
    // Not a JWT we can read. The other checks still apply.
    return false;
  }
}

/**
 * Reads are written out literally because the bundler substitutes on the exact
 * text `process.env.EXPO_PUBLIC_*`.
 */
const raw = {
  apiAdapter: process.env.EXPO_PUBLIC_API_ADAPTER,
  appEnv: process.env.EXPO_PUBLIC_APP_ENV,
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  traceBaseUrl: process.env.EXPO_PUBLIC_TRACE_BASE_URL,
  sentryDsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
};

// Treat empty strings as absent so a blank line in .env falls back to the
// default rather than failing a format check.
const cleaned = Object.fromEntries(
  Object.entries(raw).filter(([, value]) => value !== undefined && value !== ''),
);

const parsed = schema.safeParse(cleaned);

if (!parsed.success) {
  const detail = parsed.error.issues
    .map((issue) => `  • ${issue.path.join('.') || '(root)'}: ${issue.message}`)
    .join('\n');

  throw new Error(
    `Invalid environment configuration.\n\n${detail}\n\n` +
      'Check apps/mobile/.env against apps/mobile/.env.example.',
  );
}

export const env = Object.freeze(parsed.data);

/** True when running against the seeded in-app data rather than a real API. */
export const isMockBackend = env.apiAdapter === ApiAdapterKind.MOCK;

export const isProduction = env.appEnv === AppEnvironment.PRODUCTION;

/** The public consumer trace URL for a meat batch label. */
export function publicTraceUrl(batchCode: string): string {
  return `${env.traceBaseUrl.replace(/\/$/, '')}/b/${batchCode}`;
}
