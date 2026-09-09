/**
 * The error vocabulary shared by every adapter.
 *
 * Screens never see a Supabase error, an HTTP status or a Postgres error code.
 * Each adapter translates its own failures into an `ApiError` carrying one of
 * these codes, so error handling is written once and does not change when the
 * backend does.
 *
 * Brief 16: error states explain what failed and what to do next. Every code
 * therefore has a matching i18n key, and no raw code is ever shown to a user.
 */

export const ApiErrorCode = {
  /* Transport and infrastructure */
  OFFLINE: 'OFFLINE',
  TIMEOUT: 'TIMEOUT',
  SERVER_ERROR: 'SERVER_ERROR',
  RATE_LIMITED: 'RATE_LIMITED',

  /* Authentication and authorisation */
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  SESSION_EXPIRED: 'SESSION_EXPIRED',
  NOT_AUTHENTICATED: 'NOT_AUTHENTICATED',
  FORBIDDEN: 'FORBIDDEN',
  PHONE_NOT_VERIFIED: 'PHONE_NOT_VERIFIED',
  ACCOUNT_SUSPENDED: 'ACCOUNT_SUSPENDED',
  ACCOUNT_NOT_VERIFIED: 'ACCOUNT_NOT_VERIFIED',
  OTP_INVALID: 'OTP_INVALID',
  OTP_EXPIRED: 'OTP_EXPIRED',
  TOO_MANY_ATTEMPTS: 'TOO_MANY_ATTEMPTS',
  REAUTH_REQUIRED: 'REAUTH_REQUIRED',

  /* Validation */
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  WEAK_PASSWORD: 'WEAK_PASSWORD',
  DUPLICATE: 'DUPLICATE',

  /* Domain */
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  ILLEGAL_TRANSITION: 'ILLEGAL_TRANSITION',
  ANIMAL_NOT_ELIGIBLE: 'ANIMAL_NOT_ELIGIBLE',
  ANIMAL_FLAGGED: 'ANIMAL_FLAGGED',
  OFFER_CEILING_EXCEEDED: 'OFFER_CEILING_EXCEEDED',
  PERMIT_REQUIRED: 'PERMIT_REQUIRED',

  /* QR */
  QR_MALFORMED: 'QR_MALFORMED',
  QR_SIGNATURE_INVALID: 'QR_SIGNATURE_INVALID',
  QR_UNKNOWN_SUBJECT: 'QR_UNKNOWN_SUBJECT',
  QR_REVOKED: 'QR_REVOKED',

  /* Offline queue */
  REQUIRES_CONNECTIVITY: 'REQUIRES_CONNECTIVITY',
  SYNC_CONFLICT: 'SYNC_CONFLICT',
} as const;
export type ApiErrorCode = (typeof ApiErrorCode)[keyof typeof ApiErrorCode];

/** Per-field messages from a server-side validation failure. */
export type FieldErrors = Readonly<Record<string, string>>;

export interface ApiErrorOptions {
  /** Field-level detail, surfaced beneath the offending input. */
  readonly fields?: FieldErrors;
  /** Whether retrying the identical request could plausibly succeed. */
  readonly retryable?: boolean;
  /** For RATE_LIMITED: seconds until the caller may try again. */
  readonly retryAfterSeconds?: number;
  /** Underlying cause, kept for Sentry but never shown to a user. */
  readonly cause?: unknown;
  /** Extra context for the log, e.g. the offending status transition. */
  readonly context?: Readonly<Record<string, unknown>>;
}

/**
 * The only error type screens handle.
 *
 * `message` is developer-facing and goes to Sentry. What the user reads comes
 * from `i18nKey`, so a message is never leaked raw into the interface.
 */
export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly fields: FieldErrors | undefined;
  readonly retryable: boolean;
  readonly retryAfterSeconds: number | undefined;
  readonly context: Readonly<Record<string, unknown>> | undefined;

  constructor(code: ApiErrorCode, message: string, options: ApiErrorOptions = {}) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.name = 'ApiError';
    this.code = code;
    this.fields = options.fields;
    this.retryable = options.retryable ?? DEFAULT_RETRYABLE.has(code);
    this.retryAfterSeconds = options.retryAfterSeconds;
    this.context = options.context;
  }

  /** i18n key for the user-facing explanation. */
  get i18nKey(): string {
    return `error.${this.code}`;
  }

  static is(value: unknown): value is ApiError {
    return value instanceof ApiError;
  }

  /** Narrow to a specific code without a second type guard at the call site. */
  static hasCode(value: unknown, code: ApiErrorCode): value is ApiError {
    return value instanceof ApiError && value.code === code;
  }
}

/**
 * Codes where an identical retry is worth offering.
 *
 * Everything else is a deterministic refusal: retrying a FORBIDDEN or an
 * ILLEGAL_TRANSITION just produces the same answer and trains users to tap
 * "try again" at a wall.
 */
const DEFAULT_RETRYABLE: ReadonlySet<ApiErrorCode> = new Set([
  ApiErrorCode.OFFLINE,
  ApiErrorCode.TIMEOUT,
  ApiErrorCode.SERVER_ERROR,
  ApiErrorCode.RATE_LIMITED,
]);

/**
 * Whether React Query should retry a failed call.
 *
 * Passed as the `retry` predicate on the query client so that retry policy is
 * decided by the error vocabulary rather than re-stated at each call site.
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (!ApiError.is(error)) return failureCount < 2;
  if (error.code === ApiErrorCode.RATE_LIMITED) return false;
  return error.retryable && failureCount < 3;
}
