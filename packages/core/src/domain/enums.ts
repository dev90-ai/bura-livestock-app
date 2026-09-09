/**
 * Controlled vocabularies.
 *
 * Every value here maps 1:1 to a PostgreSQL enum type of the same snake_case
 * name. When the Supabase migrations land, `supabase gen types typescript`
 * must produce unions identical to these. A mismatch is a build failure, not
 * a runtime surprise.
 *
 * Declared as const objects rather than TS `enum` so the emitted JavaScript is
 * a plain object with no runtime enum shim, which keeps the values usable as
 * literal types under `isolatedModules`.
 */

/** Derive the string-literal union from a const vocabulary object. */
type ValuesOf<T extends Record<string, string>> = T[keyof T];

/* ------------------------------------------------------------------ *
 * Identity and access
 * ------------------------------------------------------------------ */

/**
 * `user_role` -- chosen once at sign-up, mutable only by an administrator.
 *
 * Five roles, four of them selectable. ADMIN accounts are provisioned
 * internally and never offered on the sign-up screen.
 *
 * The veterinary officer and the meat processor are full account types rather
 * than sub-roles: a vet is not an administrator, and a processor is not a
 * trader. Each has its own dashboard, its own navigation and its own
 * permission set.
 */
export const UserRole = {
  FARMER: 'FARMER',
  TRADER: 'TRADER',
  VET_OFFICER: 'VET_OFFICER',
  PROCESSOR: 'PROCESSOR',
  ADMIN: 'ADMIN',
} as const;
export type UserRole = ValuesOf<typeof UserRole>;

/** The roles a person may choose when creating their own account. */
export const SELECTABLE_ROLES = [
  UserRole.FARMER,
  UserRole.TRADER,
  UserRole.VET_OFFICER,
  UserRole.PROCESSOR,
] as const;
export type SelectableRole = (typeof SELECTABLE_ROLES)[number];

export function isSelectableRole(role: UserRole): role is SelectableRole {
  return role !== UserRole.ADMIN;
}

/** `verification_status` -- applies to users, documents and animals alike. */
export const VerificationStatus = {
  UNVERIFIED: 'UNVERIFIED',
  PENDING: 'PENDING',
  VERIFIED: 'VERIFIED',
  REJECTED: 'REJECTED',
  EXPIRED: 'EXPIRED',
} as const;
export type VerificationStatus = ValuesOf<typeof VerificationStatus>;

/** `account_status` -- soft-delete and suspension states. */
export const AccountStatus = {
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
  DEACTIVATED: 'DEACTIVATED',
} as const;
export type AccountStatus = ValuesOf<typeof AccountStatus>;

/** `business_type` -- commercial classification of a buyer/processor. */
export const BusinessType = {
  TRADER: 'TRADER',
  BUTCHERY: 'BUTCHERY',
  ABATTOIR: 'ABATTOIR',
  EXPORTER: 'EXPORTER',
} as const;
export type BusinessType = ValuesOf<typeof BusinessType>;

/** `document_type` -- identity and business documents submitted for review. */
export const DocumentType = {
  NATIONAL_ID_FRONT: 'NATIONAL_ID_FRONT',
  NATIONAL_ID_BACK: 'NATIONAL_ID_BACK',
  BUSINESS_LICENCE: 'BUSINESS_LICENCE',
  KRA_PIN_CERTIFICATE: 'KRA_PIN_CERTIFICATE',
  FACILITY_PERMIT: 'FACILITY_PERMIT',
  VET_PRACTICE_LICENCE: 'VET_PRACTICE_LICENCE',
} as const;
export type DocumentType = ValuesOf<typeof DocumentType>;

/* ------------------------------------------------------------------ *
 * Animal
 * ------------------------------------------------------------------ */

/**
 * `animal_status` -- a DERIVED convenience column. The authoritative history
 * is `animal_trace_events` (brief 7). Never written directly by a client; it
 * is recomputed by the same SECURITY DEFINER function that appends the event.
 */
export const AnimalStatus = {
  REGISTERED: 'REGISTERED',
  VERIFIED: 'VERIFIED',
  AVAILABLE_FOR_SALE: 'AVAILABLE_FOR_SALE',
  OFFER_PENDING: 'OFFER_PENDING',
  SOLD: 'SOLD',
  IN_TRANSIT: 'IN_TRANSIT',
  RECEIVED: 'RECEIVED',
  SLAUGHTERED: 'SLAUGHTERED',
  PROCESSED: 'PROCESSED',
  FLAGGED: 'FLAGGED',
  STOLEN: 'STOLEN',
  DECEASED: 'DECEASED',
  ARCHIVED: 'ARCHIVED',
} as const;
export type AnimalStatus = ValuesOf<typeof AnimalStatus>;

/** `animal_sex` */
export const AnimalSex = {
  MALE: 'MALE',
  FEMALE: 'FEMALE',
  CASTRATED_MALE: 'CASTRATED_MALE',
} as const;
export type AnimalSex = ValuesOf<typeof AnimalSex>;

/** How age was established, since few animals here have birth records. */
export const AgeSource = {
  KNOWN_BIRTH_DATE: 'KNOWN_BIRTH_DATE',
  DENTITION_ESTIMATE: 'DENTITION_ESTIMATE',
  OWNER_ESTIMATE: 'OWNER_ESTIMATE',
} as const;
export type AgeSource = ValuesOf<typeof AgeSource>;

/** `photo_angle` -- the muzzle shot is mandatory for cattle (brief 3.1). */
export const PhotoAngle = {
  LEFT_FLANK: 'LEFT_FLANK',
  RIGHT_FLANK: 'RIGHT_FLANK',
  FRONT: 'FRONT',
  REAR: 'REAR',
  MUZZLE: 'MUZZLE',
  EAR_TAG: 'EAR_TAG',
  DISTINGUISHING_MARK: 'DISTINGUISHING_MARK',
} as const;
export type PhotoAngle = ValuesOf<typeof PhotoAngle>;

/* ------------------------------------------------------------------ *
 * Health and veterinary
 * ------------------------------------------------------------------ */

/** `health_record_type` */
export const HealthRecordType = {
  VACCINATION: 'VACCINATION',
  TREATMENT: 'TREATMENT',
  DEWORMING: 'DEWORMING',
  ROUTINE_EXAMINATION: 'ROUTINE_EXAMINATION',
  DISEASE_INCIDENT: 'DISEASE_INCIDENT',
  INJURY: 'INJURY',
} as const;
export type HealthRecordType = ValuesOf<typeof HealthRecordType>;

/** `inspection_result` -- ante-mortem and post-mortem alike. */
export const InspectionResult = {
  PASS: 'PASS',
  CONDITIONAL: 'CONDITIONAL',
  REJECT: 'REJECT',
} as const;
export type InspectionResult = ValuesOf<typeof InspectionResult>;

/** `inspection_stage` */
export const InspectionStage = {
  ANTE_MORTEM: 'ANTE_MORTEM',
  POST_MORTEM: 'POST_MORTEM',
} as const;
export type InspectionStage = ValuesOf<typeof InspectionStage>;

/** `outbreak_severity` -- drives how loudly an alert is broadcast. */
export const OutbreakSeverity = {
  ADVISORY: 'ADVISORY',
  WARNING: 'WARNING',
  QUARANTINE: 'QUARANTINE',
} as const;
export type OutbreakSeverity = ValuesOf<typeof OutbreakSeverity>;

/* ------------------------------------------------------------------ *
 * Marketplace and trade
 * ------------------------------------------------------------------ */

/** `listing_status` */
export const ListingStatus = {
  DRAFT: 'DRAFT',
  ACTIVE: 'ACTIVE',
  RESERVED: 'RESERVED',
  SOLD: 'SOLD',
  WITHDRAWN: 'WITHDRAWN',
  EXPIRED: 'EXPIRED',
} as const;
export type ListingStatus = ValuesOf<typeof ListingStatus>;

/** `offer_status` */
export const OfferStatus = {
  PENDING: 'PENDING',
  COUNTERED: 'COUNTERED',
  ACCEPTED: 'ACCEPTED',
  REJECTED: 'REJECTED',
  WITHDRAWN: 'WITHDRAWN',
  EXPIRED: 'EXPIRED',
  SUPERSEDED: 'SUPERSEDED',
} as const;
export type OfferStatus = ValuesOf<typeof OfferStatus>;

/**
 * `transaction_status` -- the state machine of brief 8. Legal transitions live
 * in `domain/machines/transaction.ts` and are enforced in the database; this
 * enum only names the states.
 */
export const TransactionStatus = {
  OFFER_MADE: 'OFFER_MADE',
  OFFER_COUNTERED: 'OFFER_COUNTERED',
  OFFER_ACCEPTED: 'OFFER_ACCEPTED',
  PAYMENT_PENDING: 'PAYMENT_PENDING',
  PAYMENT_CONFIRMED: 'PAYMENT_CONFIRMED',
  OWNERSHIP_TRANSFERRED: 'OWNERSHIP_TRANSFERRED',
  IN_TRANSIT: 'IN_TRANSIT',
  RECEIVED_BY_PROCESSOR: 'RECEIVED_BY_PROCESSOR',
  COMPLETED: 'COMPLETED',
  OFFER_REJECTED: 'OFFER_REJECTED',
  OFFER_EXPIRED: 'OFFER_EXPIRED',
  CANCELLED: 'CANCELLED',
  DISPUTED: 'DISPUTED',
  RESOLVED: 'RESOLVED',
} as const;
export type TransactionStatus = ValuesOf<typeof TransactionStatus>;

/** `payment_status` -- the Daraja callback is the source of truth (brief 8). */
export const PaymentStatus = {
  INITIATED: 'INITIATED',
  STK_PUSHED: 'STK_PUSHED',
  HELD_IN_ESCROW: 'HELD_IN_ESCROW',
  RELEASED: 'RELEASED',
  REFUNDED: 'REFUNDED',
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
  TIMED_OUT: 'TIMED_OUT',
} as const;
export type PaymentStatus = ValuesOf<typeof PaymentStatus>;

/** `payment_method` */
export const PaymentMethod = {
  MPESA_STK: 'MPESA_STK',
  MPESA_C2B: 'MPESA_C2B',
  CASH_ON_COLLECTION: 'CASH_ON_COLLECTION',
} as const;
export type PaymentMethod = ValuesOf<typeof PaymentMethod>;

/** `dispute_status` */
export const DisputeStatus = {
  RAISED: 'RAISED',
  UNDER_REVIEW: 'UNDER_REVIEW',
  AWAITING_EVIDENCE: 'AWAITING_EVIDENCE',
  RESOLVED_BUYER: 'RESOLVED_BUYER',
  RESOLVED_SELLER: 'RESOLVED_SELLER',
  RESOLVED_SPLIT: 'RESOLVED_SPLIT',
  WITHDRAWN: 'WITHDRAWN',
} as const;
export type DisputeStatus = ValuesOf<typeof DisputeStatus>;

/* ------------------------------------------------------------------ *
 * Movement and enforcement
 * ------------------------------------------------------------------ */

/** `permit_status` -- an approved permit gates the IN_TRANSIT status. */
export const PermitStatus = {
  REQUESTED: 'REQUESTED',
  APPROVED: 'APPROVED',
  CONDITIONAL: 'CONDITIONAL',
  REJECTED: 'REJECTED',
  IN_USE: 'IN_USE',
  COMPLETED: 'COMPLETED',
  EXPIRED: 'EXPIRED',
  REVOKED: 'REVOKED',
} as const;
export type PermitStatus = ValuesOf<typeof PermitStatus>;

/** `movement_purpose` */
export const MovementPurpose = {
  SALE: 'SALE',
  SLAUGHTER: 'SLAUGHTER',
  GRAZING: 'GRAZING',
  BREEDING: 'BREEDING',
  VETERINARY_TREATMENT: 'VETERINARY_TREATMENT',
  RELOCATION: 'RELOCATION',
} as const;
export type MovementPurpose = ValuesOf<typeof MovementPurpose>;

/** `theft_report_status` */
export const TheftReportStatus = {
  OPEN: 'OPEN',
  UNDER_INVESTIGATION: 'UNDER_INVESTIGATION',
  RECOVERED: 'RECOVERED',
  CLOSED_UNRESOLVED: 'CLOSED_UNRESOLVED',
  WITHDRAWN: 'WITHDRAWN',
} as const;
export type TheftReportStatus = ValuesOf<typeof TheftReportStatus>;

/** `loss_reason` -- why an animal left the herd other than by sale. */
export const LossReason = {
  DISEASE: 'DISEASE',
  DROUGHT: 'DROUGHT',
  PREDATION: 'PREDATION',
  ACCIDENT: 'ACCIDENT',
  THEFT: 'THEFT',
  SLAUGHTERED_HOME: 'SLAUGHTERED_HOME',
  UNKNOWN: 'UNKNOWN',
} as const;
export type LossReason = ValuesOf<typeof LossReason>;

/* ------------------------------------------------------------------ *
 * Processing and meat
 * ------------------------------------------------------------------ */

/** `processing_status` */
export const ProcessingStatus = {
  RECEIVED: 'RECEIVED',
  ANTE_MORTEM_PASSED: 'ANTE_MORTEM_PASSED',
  ANTE_MORTEM_REJECTED: 'ANTE_MORTEM_REJECTED',
  SLAUGHTERED: 'SLAUGHTERED',
  POST_MORTEM_PASSED: 'POST_MORTEM_PASSED',
  POST_MORTEM_CONDEMNED: 'POST_MORTEM_CONDEMNED',
  PROCESSED: 'PROCESSED',
  DISPATCHED: 'DISPATCHED',
} as const;
export type ProcessingStatus = ValuesOf<typeof ProcessingStatus>;

/** `slaughter_method` -- halal matters commercially in this county. */
export const SlaughterMethod = {
  HALAL: 'HALAL',
  CAPTIVE_BOLT: 'CAPTIVE_BOLT',
  ELECTRICAL_STUNNING: 'ELECTRICAL_STUNNING',
} as const;
export type SlaughterMethod = ValuesOf<typeof SlaughterMethod>;

/** `carcass_grade` -- Kenyan carcass classification, simplified. */
export const CarcassGrade = {
  PRIME: 'PRIME',
  CHOICE: 'CHOICE',
  STANDARD: 'STANDARD',
  COMMERCIAL: 'COMMERCIAL',
  MANUFACTURING: 'MANUFACTURING',
} as const;
export type CarcassGrade = ValuesOf<typeof CarcassGrade>;

/** `meat_product_type` */
export const MeatProductType = {
  WHOLE_CARCASS: 'WHOLE_CARCASS',
  HALF_CARCASS: 'HALF_CARCASS',
  PRIMAL_CUT: 'PRIMAL_CUT',
  MINCE: 'MINCE',
  OFFAL: 'OFFAL',
  HIDE: 'HIDE',
} as const;
export type MeatProductType = ValuesOf<typeof MeatProductType>;

/** `storage_condition` */
export const StorageCondition = {
  CHILLED: 'CHILLED',
  FROZEN: 'FROZEN',
  AMBIENT: 'AMBIENT',
} as const;
export type StorageCondition = ValuesOf<typeof StorageCondition>;

/** `destination_type` */
export const DestinationType = {
  WHOLESALER: 'WHOLESALER',
  BUTCHERY: 'BUTCHERY',
  MARKET: 'MARKET',
  EXPORT: 'EXPORT',
  INSTITUTIONAL: 'INSTITUTIONAL',
} as const;
export type DestinationType = ValuesOf<typeof DestinationType>;

/* ------------------------------------------------------------------ *
 * Traceability
 * ------------------------------------------------------------------ */

/**
 * `trace_event_type` -- the append-only vocabulary of brief 7.
 * Adding a value is a migration; removing one is forbidden, because
 * historical rows already reference it.
 */
export const TraceEventType = {
  REGISTERED: 'REGISTERED',
  PHOTO_ADDED: 'PHOTO_ADDED',
  HEALTH_RECORD_ADDED: 'HEALTH_RECORD_ADDED',
  VACCINATED: 'VACCINATED',
  TREATED: 'TREATED',
  VERIFIED: 'VERIFIED',
  VERIFICATION_REJECTED: 'VERIFICATION_REJECTED',
  LISTED_FOR_SALE: 'LISTED_FOR_SALE',
  LISTING_UPDATED: 'LISTING_UPDATED',
  LISTING_WITHDRAWN: 'LISTING_WITHDRAWN',
  OFFER_RECEIVED: 'OFFER_RECEIVED',
  OFFER_ACCEPTED: 'OFFER_ACCEPTED',
  PAYMENT_CONFIRMED: 'PAYMENT_CONFIRMED',
  OWNERSHIP_TRANSFERRED: 'OWNERSHIP_TRANSFERRED',
  PERMIT_ISSUED: 'PERMIT_ISSUED',
  IN_TRANSIT: 'IN_TRANSIT',
  RECEIVED_AT_FACILITY: 'RECEIVED_AT_FACILITY',
  ANTE_MORTEM_INSPECTION: 'ANTE_MORTEM_INSPECTION',
  SLAUGHTERED: 'SLAUGHTERED',
  POST_MORTEM_INSPECTION: 'POST_MORTEM_INSPECTION',
  MEAT_BATCH_CREATED: 'MEAT_BATCH_CREATED',
  PROCESSED: 'PROCESSED',
  DISPATCHED: 'DISPATCHED',
  REPORTED_STOLEN: 'REPORTED_STOLEN',
  RECOVERED: 'RECOVERED',
  DECEASED: 'DECEASED',
  FLAGGED: 'FLAGGED',
  ARCHIVED: 'ARCHIVED',
} as const;
export type TraceEventType = ValuesOf<typeof TraceEventType>;

/** The five stages the timeline groups events into (brief 7). */
export const TraceStage = {
  REGISTRATION: 'REGISTRATION',
  HEALTH: 'HEALTH',
  TRADING: 'TRADING',
  MOVEMENT: 'MOVEMENT',
  PROCESSING: 'PROCESSING',
} as const;
export type TraceStage = ValuesOf<typeof TraceStage>;

/**
 * Which stage each event belongs to. Typed as a total record, so adding a new
 * `TraceEventType` without classifying it fails the type-check.
 */
export const TRACE_EVENT_STAGE: Readonly<Record<TraceEventType, TraceStage>> = {
  REGISTERED: TraceStage.REGISTRATION,
  PHOTO_ADDED: TraceStage.REGISTRATION,
  VERIFIED: TraceStage.REGISTRATION,
  VERIFICATION_REJECTED: TraceStage.REGISTRATION,
  ARCHIVED: TraceStage.REGISTRATION,

  HEALTH_RECORD_ADDED: TraceStage.HEALTH,
  VACCINATED: TraceStage.HEALTH,
  TREATED: TraceStage.HEALTH,
  DECEASED: TraceStage.HEALTH,

  LISTED_FOR_SALE: TraceStage.TRADING,
  LISTING_UPDATED: TraceStage.TRADING,
  LISTING_WITHDRAWN: TraceStage.TRADING,
  OFFER_RECEIVED: TraceStage.TRADING,
  OFFER_ACCEPTED: TraceStage.TRADING,
  PAYMENT_CONFIRMED: TraceStage.TRADING,
  OWNERSHIP_TRANSFERRED: TraceStage.TRADING,

  PERMIT_ISSUED: TraceStage.MOVEMENT,
  IN_TRANSIT: TraceStage.MOVEMENT,
  REPORTED_STOLEN: TraceStage.MOVEMENT,
  RECOVERED: TraceStage.MOVEMENT,
  FLAGGED: TraceStage.MOVEMENT,

  RECEIVED_AT_FACILITY: TraceStage.PROCESSING,
  ANTE_MORTEM_INSPECTION: TraceStage.PROCESSING,
  SLAUGHTERED: TraceStage.PROCESSING,
  POST_MORTEM_INSPECTION: TraceStage.PROCESSING,
  MEAT_BATCH_CREATED: TraceStage.PROCESSING,
  PROCESSED: TraceStage.PROCESSING,
  DISPATCHED: TraceStage.PROCESSING,
};

/* ------------------------------------------------------------------ *
 * Notifications
 * ------------------------------------------------------------------ */

/** `notification_type` */
export const NotificationType = {
  ANIMAL_VERIFIED: 'ANIMAL_VERIFIED',
  ANIMAL_VERIFICATION_REJECTED: 'ANIMAL_VERIFICATION_REJECTED',
  OFFER_RECEIVED: 'OFFER_RECEIVED',
  OFFER_COUNTERED: 'OFFER_COUNTERED',
  OFFER_ACCEPTED: 'OFFER_ACCEPTED',
  OFFER_REJECTED: 'OFFER_REJECTED',
  PAYMENT_RECEIVED: 'PAYMENT_RECEIVED',
  PAYMENT_CONFIRMED: 'PAYMENT_CONFIRMED',
  OWNERSHIP_TRANSFERRED: 'OWNERSHIP_TRANSFERRED',
  VACCINATION_DUE: 'VACCINATION_DUE',
  PERMIT_APPROVED: 'PERMIT_APPROVED',
  PERMIT_EXPIRING: 'PERMIT_EXPIRING',
  ANIMAL_SCANNED: 'ANIMAL_SCANNED',
  ANIMAL_FLAGGED: 'ANIMAL_FLAGGED',
  PROCESSING_UPDATE: 'PROCESSING_UPDATE',
  SAVED_SEARCH_MATCH: 'SAVED_SEARCH_MATCH',
  ACCOUNT_VERIFICATION_RESULT: 'ACCOUNT_VERIFICATION_RESULT',
  READY_FOR_COLLECTION: 'READY_FOR_COLLECTION',
  OUTBREAK_ALERT: 'OUTBREAK_ALERT',
  DISPUTE_RAISED: 'DISPUTE_RAISED',
  DISPUTE_RESOLVED: 'DISPUTE_RESOLVED',
  MESSAGE_RECEIVED: 'MESSAGE_RECEIVED',
  SYSTEM_ANNOUNCEMENT: 'SYSTEM_ANNOUNCEMENT',
} as const;
export type NotificationType = ValuesOf<typeof NotificationType>;

/** Delivery channels. SMS is reserved for the critical set (brief 11). */
export const NotificationChannel = {
  IN_APP: 'IN_APP',
  PUSH: 'PUSH',
  SMS: 'SMS',
} as const;
export type NotificationChannel = ValuesOf<typeof NotificationChannel>;

/** Categories the user can mute per channel. */
export const NotificationCategory = {
  TRADING: 'TRADING',
  HEALTH: 'HEALTH',
  SECURITY: 'SECURITY',
  MOVEMENT: 'MOVEMENT',
  PROCESSING: 'PROCESSING',
  ACCOUNT: 'ACCOUNT',
} as const;
export type NotificationCategory = ValuesOf<typeof NotificationCategory>;

/* ------------------------------------------------------------------ *
 * Platform
 * ------------------------------------------------------------------ */

/** `language` -- brief 10 requires English and Kiswahili from day one. */
export const Language = {
  EN: 'en',
  SW: 'sw',
} as const;
export type Language = ValuesOf<typeof Language>;

/** `sync_state` -- offline write-queue item lifecycle (brief 15). */
export const SyncState = {
  PENDING: 'PENDING',
  IN_FLIGHT: 'IN_FLIGHT',
  SYNCED: 'SYNCED',
  FAILED: 'FAILED',
  CONFLICTED: 'CONFLICTED',
} as const;
export type SyncState = ValuesOf<typeof SyncState>;
