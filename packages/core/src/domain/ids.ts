/**
 * Identifier formats and the QR payload codec.
 *
 * Two rules govern this file:
 *
 * 1. Sequences are NEVER generated on the client. `formatAnimalCode` exists so
 *    the app can render and parse a code the server minted; the number itself
 *    comes from a per-species PostgreSQL sequence inside the registering
 *    transaction (brief 6). The mock adapter emulates that with a single
 *    serialised counter so the offline queue behaves the same way.
 *
 * 2. The QR payload is verified server-side. `parseQrPayload` checks shape and
 *    extracts the signature, but it deliberately CANNOT tell you whether the
 *    signature is valid -- that requires the HMAC secret, which never leaves
 *    the server. A client that treats a well-formed payload as authentic is a
 *    forged-tag vulnerability.
 */

/* ------------------------------------------------------------------ *
 * Branded identifier types
 * ------------------------------------------------------------------ */

declare const brand: unique symbol;
type Brand<T, B extends string> = T & { readonly [brand]: B };

/** A UUID primary key from the database. */
export type Uuid = Brand<string, 'Uuid'>;

/** The human-readable animal code, e.g. `COW-000125`. */
export type AnimalCode = Brand<string, 'AnimalCode'>;

/** The human-readable meat batch code, e.g. `MB-000782` or `MB-000782-A`. */
export type MeatBatchCode = Brand<string, 'MeatBatchCode'>;

/* ------------------------------------------------------------------ *
 * Species prefixes
 * ------------------------------------------------------------------ */

/**
 * Three-letter prefix per species. These are part of the printed tag and are
 * therefore permanent -- changing one would orphan every tag already in the
 * field. Add new species by appending, never by editing.
 */
export const SPECIES_PREFIX = {
  CATTLE: 'COW',
  GOAT: 'GOT',
  SHEEP: 'SHP',
  CAMEL: 'CML',
  DONKEY: 'DNK',
} as const;

export type SpeciesKey = keyof typeof SPECIES_PREFIX;
export type SpeciesPrefix = (typeof SPECIES_PREFIX)[SpeciesKey];

const PREFIX_TO_SPECIES: Readonly<Record<string, SpeciesKey>> = Object.freeze(
  Object.fromEntries(
    Object.entries(SPECIES_PREFIX).map(([key, prefix]) => [prefix, key as SpeciesKey]),
  ) as Record<string, SpeciesKey>,
);

/** Width of the zero-padded sequence in a printed animal code. */
export const ANIMAL_SEQUENCE_WIDTH = 6;

/* ------------------------------------------------------------------ *
 * Animal codes
 * ------------------------------------------------------------------ */

const ANIMAL_CODE_PATTERN = /^(COW|GOT|SHP|CML|DNK)-(\d{6})$/;

/**
 * Render a server-issued sequence number as a printable animal code.
 * Throws on a sequence that cannot be represented, rather than silently
 * truncating and colliding with an existing tag.
 */
export function formatAnimalCode(species: SpeciesKey, sequence: number): AnimalCode {
  if (!Number.isInteger(sequence) || sequence < 1) {
    throw new RangeError(`Animal sequence must be a positive integer, received ${sequence}`);
  }
  const maximum = 10 ** ANIMAL_SEQUENCE_WIDTH - 1;
  if (sequence > maximum) {
    throw new RangeError(
      `Animal sequence ${sequence} exceeds the ${ANIMAL_SEQUENCE_WIDTH}-digit tag format. ` +
        'Widen ANIMAL_SEQUENCE_WIDTH and reissue tags before this can happen.',
    );
  }
  const padded = String(sequence).padStart(ANIMAL_SEQUENCE_WIDTH, '0');
  return `${SPECIES_PREFIX[species]}-${padded}` as AnimalCode;
}

export interface ParsedAnimalCode {
  readonly code: AnimalCode;
  readonly species: SpeciesKey;
  readonly prefix: SpeciesPrefix;
  readonly sequence: number;
}

/**
 * Parse a printed or hand-typed animal code. Accepts surrounding whitespace and
 * lower case, because this also backs the "enter ID manually" fallback used
 * when a tag is too damaged to scan (brief 6).
 */
export function parseAnimalCode(input: string): ParsedAnimalCode | null {
  const normalised = input.trim().toUpperCase();
  const match = ANIMAL_CODE_PATTERN.exec(normalised);
  if (match === null) return null;

  const prefix = match[1] as SpeciesPrefix;
  const species = PREFIX_TO_SPECIES[prefix];
  if (species === undefined) return null;

  return {
    code: normalised as AnimalCode,
    species,
    prefix,
    sequence: Number.parseInt(match[2] as string, 10),
  };
}

export function isAnimalCode(input: string): input is AnimalCode {
  return ANIMAL_CODE_PATTERN.test(input.trim().toUpperCase());
}

/* ------------------------------------------------------------------ *
 * Meat batch codes
 * ------------------------------------------------------------------ */

const MEAT_BATCH_PATTERN = /^MB-(\d{6})(?:-([A-Z]))?$/;
export const MEAT_BATCH_SEQUENCE_WIDTH = 6;

/**
 * Render a meat batch code. `split` is the primal-cut suffix used when one
 * carcass yields several batches -- MB-000782-A, MB-000782-B -- all of which
 * still resolve to a single source animal (brief 9).
 */
export function formatMeatBatchCode(sequence: number, split?: string): MeatBatchCode {
  if (!Number.isInteger(sequence) || sequence < 1) {
    throw new RangeError(`Meat batch sequence must be a positive integer, received ${sequence}`);
  }
  const padded = String(sequence).padStart(MEAT_BATCH_SEQUENCE_WIDTH, '0');
  if (split === undefined) return `MB-${padded}` as MeatBatchCode;

  const suffix = split.trim().toUpperCase();
  if (!/^[A-Z]$/.test(suffix)) {
    throw new RangeError(`Carcass split suffix must be a single letter A-Z, received "${split}"`);
  }
  return `MB-${padded}-${suffix}` as MeatBatchCode;
}

export interface ParsedMeatBatchCode {
  readonly code: MeatBatchCode;
  readonly sequence: number;
  /** Present only when the carcass was split into multiple batches. */
  readonly split: string | null;
}

export function parseMeatBatchCode(input: string): ParsedMeatBatchCode | null {
  const normalised = input.trim().toUpperCase();
  const match = MEAT_BATCH_PATTERN.exec(normalised);
  if (match === null) return null;

  return {
    code: normalised as MeatBatchCode,
    sequence: Number.parseInt(match[1] as string, 10),
    split: match[2] ?? null,
  };
}

/* ------------------------------------------------------------------ *
 * QR payload codec
 * ------------------------------------------------------------------ */

/**
 * Payload version marker. Bump when the payload shape changes so that old tags
 * printed under v1 keep resolving while new tags carry the new shape.
 */
export const QR_PAYLOAD_VERSION = 1;

/** Namespace prefix printed into every tag: `BLV` + version. */
export const QR_NAMESPACE = 'BLV';

/** What kind of thing a scanned code points at. */
export const QrSubject = {
  ANIMAL: 'ANIMAL',
  MEAT_BATCH: 'MEAT_BATCH',
  MOVEMENT_PERMIT: 'MOVEMENT_PERMIT',
} as const;
export type QrSubject = (typeof QrSubject)[keyof typeof QrSubject];

/** Truncated-HMAC length in hex characters. */
export const QR_SIGNATURE_LENGTH = 6;

const QR_PATTERN = new RegExp(
  `^${QR_NAMESPACE}(\\d+):([A-Z0-9-]{3,32}):([0-9a-f]{${QR_SIGNATURE_LENGTH}})$`,
);

export interface QrPayload {
  readonly version: number;
  /** The public code -- an animal code, batch code or permit code. */
  readonly code: string;
  /** Truncated HMAC. Opaque to the client; only the server can validate it. */
  readonly signature: string;
  /** Inferred from the code shape, for routing the scan result screen. */
  readonly subject: QrSubject;
}

/**
 * Build the string that gets encoded into a QR image.
 *
 * The signature must be supplied by the server. There is intentionally no
 * client-side signing helper: if the HMAC secret were reachable from the
 * bundle, anyone could mint a valid tag for an animal they do not own.
 */
export function buildQrPayload(code: string, signature: string): string {
  const normalisedCode = code.trim().toUpperCase();
  const normalisedSignature = signature.trim().toLowerCase();

  if (!new RegExp(`^[0-9a-f]{${QR_SIGNATURE_LENGTH}}$`).test(normalisedSignature)) {
    throw new RangeError(
      `QR signature must be ${QR_SIGNATURE_LENGTH} lowercase hex characters, received "${signature}"`,
    );
  }
  return `${QR_NAMESPACE}${QR_PAYLOAD_VERSION}:${normalisedCode}:${normalisedSignature}`;
}

/** Why a scanned string could not be turned into a payload. */
export const QrParseError = {
  MALFORMED: 'MALFORMED',
  UNSUPPORTED_VERSION: 'UNSUPPORTED_VERSION',
  UNKNOWN_SUBJECT: 'UNKNOWN_SUBJECT',
} as const;
export type QrParseError = (typeof QrParseError)[keyof typeof QrParseError];

export type QrParseResult =
  | { readonly ok: true; readonly payload: QrPayload }
  | { readonly ok: false; readonly error: QrParseError };

/**
 * Parse a scanned string into a payload.
 *
 * A successful parse means only "this is shaped like one of our tags". It is
 * NOT an authenticity check -- the caller must still resolve the code through
 * the server, which validates the HMAC and decides what the scanner is allowed
 * to see (brief 6).
 */
export function parseQrPayload(raw: string): QrParseResult {
  const match = QR_PATTERN.exec(raw.trim());
  if (match === null) return { ok: false, error: QrParseError.MALFORMED };

  const version = Number.parseInt(match[1] as string, 10);
  if (version !== QR_PAYLOAD_VERSION) {
    return { ok: false, error: QrParseError.UNSUPPORTED_VERSION };
  }

  const code = match[2] as string;
  const subject = inferQrSubject(code);
  if (subject === null) return { ok: false, error: QrParseError.UNKNOWN_SUBJECT };

  return {
    ok: true,
    payload: { version, code, signature: match[3] as string, subject },
  };
}

const PERMIT_PATTERN = /^MP-\d{6}$/;

function inferQrSubject(code: string): QrSubject | null {
  if (isAnimalCode(code)) return QrSubject.ANIMAL;
  if (parseMeatBatchCode(code) !== null) return QrSubject.MEAT_BATCH;
  if (PERMIT_PATTERN.test(code)) return QrSubject.MOVEMENT_PERMIT;
  return null;
}

/* ------------------------------------------------------------------ *
 * Movement permit codes
 * ------------------------------------------------------------------ */

export function formatPermitCode(sequence: number): string {
  if (!Number.isInteger(sequence) || sequence < 1) {
    throw new RangeError(`Permit sequence must be a positive integer, received ${sequence}`);
  }
  return `MP-${String(sequence).padStart(6, '0')}`;
}
