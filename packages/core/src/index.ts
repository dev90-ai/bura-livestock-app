/**
 * @bura/core -- the shared domain.
 *
 * Consumed by the Expo app today and by the Next.js admin console from phase
 * 14. Anything that both surfaces must agree on -- vocabulary, entity shapes,
 * validation, state machines, design tokens -- lives here and nowhere else.
 */

/* Vocabulary */
export * from './domain/enums';

/* Identifiers and the QR codec */
export {
  SPECIES_PREFIX,
  ANIMAL_SEQUENCE_WIDTH,
  MEAT_BATCH_SEQUENCE_WIDTH,
  QR_NAMESPACE,
  QR_PAYLOAD_VERSION,
  QR_SIGNATURE_LENGTH,
  QrSubject,
  QrParseError,
  formatAnimalCode,
  parseAnimalCode,
  isAnimalCode,
  formatMeatBatchCode,
  parseMeatBatchCode,
  formatPermitCode,
  buildQrPayload,
  parseQrPayload,
} from './domain/ids';
export type {
  AnimalCode,
  MeatBatchCode,
  ParsedAnimalCode,
  ParsedMeatBatchCode,
  QrPayload,
  QrParseResult,
  SpeciesKey,
  SpeciesPrefix,
  Uuid,
} from './domain/ids';

/* Entities */
export * from './domain/models';

/* Role identity and navigation */
export {
  RoleAccent,
  ROLE_SPECS,
  SIGN_UP_ROLE_SPECS,
  roleSpec,
  homeRouteFor,
} from './domain/roles';
export type { RoleSpec, TabSpec } from './domain/roles';

/* State machines and business rules */
export {
  TransactionActor,
  TransactionGuard,
  TRANSACTION_TRANSITIONS,
  TERMINAL_TRANSACTION_STATES,
  INITIAL_TRANSACTION_STATE,
  transitionsFrom,
  findTransition,
  canTransition,
  isTerminal,
  availableActions,
} from './domain/machines/transaction';
export type { TransactionTransition } from './domain/machines/transaction';

export {
  AnimalBlockReason,
  ANIMAL_BLOCK_REASON_I18N_KEY,
  canListForSale,
  canTransact,
  canEnterTransit,
  canSlaughter,
  canEditIdentityFields,
} from './domain/machines/animal';
export type { AnimalEligibilitySnapshot, Eligibility } from './domain/machines/animal';

/* Validation schemas, shared with the server */
export * from './schemas';

/* API contract */
export * from './api';

/* Design tokens */
export * from './theme';
