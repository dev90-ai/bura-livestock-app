-- ---------------------------------------------------------------------------
-- Controlled vocabularies
-- ---------------------------------------------------------------------------
--
-- Every type here mirrors a const object in packages/core/src/domain/enums.ts,
-- value for value. That parity is not decorative: `supabase gen types
-- typescript` derives the client unions from these types, so a mismatch
-- becomes a compile error in the app rather than a runtime surprise.
--
-- Adding a value is a migration. REMOVING one is forbidden once any row
-- references it -- PostgreSQL will not let you, and historical trace events
-- must keep resolving.
-- ---------------------------------------------------------------------------

create extension if not exists "pgcrypto";      -- gen_random_uuid, digest, hmac
create extension if not exists "pg_trgm";       -- fuzzy search on animal codes

-- ---------------------------------------------------------------------------
-- Identity and access
-- ---------------------------------------------------------------------------

-- Five roles, four of them self-selectable. ADMIN accounts are provisioned
-- internally and never offered at sign-up.
create type user_role as enum (
  'FARMER',
  'TRADER',
  'VET_OFFICER',
  'PROCESSOR',
  'ADMIN'
);

create type verification_status as enum (
  'UNVERIFIED',
  'PENDING',
  'VERIFIED',
  'REJECTED',
  'EXPIRED'
);

create type account_status as enum (
  'ACTIVE',
  'SUSPENDED',
  'DEACTIVATED'
);

create type business_type as enum (
  'TRADER',
  'BUTCHERY',
  'ABATTOIR',
  'EXPORTER'
);

create type document_type as enum (
  'NATIONAL_ID_FRONT',
  'NATIONAL_ID_BACK',
  'BUSINESS_LICENCE',
  'KRA_PIN_CERTIFICATE',
  'FACILITY_PERMIT',
  'VET_PRACTICE_LICENCE'
);

create type app_language as enum ('en', 'sw');

-- ---------------------------------------------------------------------------
-- Location
-- ---------------------------------------------------------------------------

create type location_level as enum (
  'COUNTY',
  'SUB_COUNTY',
  'WARD',
  'VILLAGE'
);

-- ---------------------------------------------------------------------------
-- Animal
-- ---------------------------------------------------------------------------

-- A DERIVED convenience column on animals. The authoritative history is
-- animal_trace_events; this is recomputed by the same function that appends
-- the event, and is never written directly by a client.
create type animal_status as enum (
  'REGISTERED',
  'VERIFIED',
  'AVAILABLE_FOR_SALE',
  'OFFER_PENDING',
  'SOLD',
  'IN_TRANSIT',
  'RECEIVED',
  'SLAUGHTERED',
  'PROCESSED',
  'FLAGGED',
  'STOLEN',
  'DECEASED',
  'ARCHIVED'
);

create type animal_sex as enum (
  'MALE',
  'FEMALE',
  'CASTRATED_MALE'
);

-- How age was established. Few animals here have birth records, so an
-- estimate from dentition is the norm rather than the exception.
create type age_source as enum (
  'KNOWN_BIRTH_DATE',
  'DENTITION_ESTIMATE',
  'OWNER_ESTIMATE'
);

create type photo_angle as enum (
  'LEFT_FLANK',
  'RIGHT_FLANK',
  'FRONT',
  'REAR',
  'MUZZLE',
  'EAR_TAG',
  'DISTINGUISHING_MARK'
);

-- ---------------------------------------------------------------------------
-- Health and veterinary
-- ---------------------------------------------------------------------------

create type health_record_type as enum (
  'VACCINATION',
  'TREATMENT',
  'DEWORMING',
  'ROUTINE_EXAMINATION',
  'DISEASE_INCIDENT',
  'INJURY'
);

create type inspection_result as enum (
  'PASS',
  'CONDITIONAL',
  'REJECT'
);

create type inspection_stage as enum (
  'ANTE_MORTEM',
  'POST_MORTEM'
);

create type outbreak_severity as enum (
  'ADVISORY',
  'WARNING',
  'QUARANTINE'
);

-- ---------------------------------------------------------------------------
-- Marketplace and trade
-- ---------------------------------------------------------------------------

create type listing_status as enum (
  'DRAFT',
  'ACTIVE',
  'RESERVED',
  'SOLD',
  'WITHDRAWN',
  'EXPIRED'
);

create type offer_status as enum (
  'PENDING',
  'COUNTERED',
  'ACCEPTED',
  'REJECTED',
  'WITHDRAWN',
  'EXPIRED',
  'SUPERSEDED'
);

-- The state machine of the brief. Legal transitions live in
-- fn_transaction_transition, not in this type: an enum can say what states
-- exist but not which moves between them are allowed.
create type transaction_status as enum (
  'OFFER_MADE',
  'OFFER_COUNTERED',
  'OFFER_ACCEPTED',
  'PAYMENT_PENDING',
  'PAYMENT_CONFIRMED',
  'OWNERSHIP_TRANSFERRED',
  'IN_TRANSIT',
  'RECEIVED_BY_PROCESSOR',
  'COMPLETED',
  'OFFER_REJECTED',
  'OFFER_EXPIRED',
  'CANCELLED',
  'DISPUTED',
  'RESOLVED'
);

create type payment_status as enum (
  'INITIATED',
  'STK_PUSHED',
  'HELD_IN_ESCROW',
  'RELEASED',
  'REFUNDED',
  'FAILED',
  'CANCELLED',
  'TIMED_OUT'
);

create type payment_method as enum (
  'MPESA_STK',
  'MPESA_C2B',
  'CASH_ON_COLLECTION'
);

create type dispute_status as enum (
  'RAISED',
  'UNDER_REVIEW',
  'AWAITING_EVIDENCE',
  'RESOLVED_BUYER',
  'RESOLVED_SELLER',
  'RESOLVED_SPLIT',
  'WITHDRAWN'
);

-- ---------------------------------------------------------------------------
-- Movement and enforcement
-- ---------------------------------------------------------------------------

create type permit_status as enum (
  'REQUESTED',
  'APPROVED',
  'CONDITIONAL',
  'REJECTED',
  'IN_USE',
  'COMPLETED',
  'EXPIRED',
  'REVOKED'
);

create type movement_purpose as enum (
  'SALE',
  'SLAUGHTER',
  'GRAZING',
  'BREEDING',
  'VETERINARY_TREATMENT',
  'RELOCATION'
);

create type theft_report_status as enum (
  'OPEN',
  'UNDER_INVESTIGATION',
  'RECOVERED',
  'CLOSED_UNRESOLVED',
  'WITHDRAWN'
);

create type loss_reason as enum (
  'DISEASE',
  'DROUGHT',
  'PREDATION',
  'ACCIDENT',
  'THEFT',
  'SLAUGHTERED_HOME',
  'UNKNOWN'
);

-- ---------------------------------------------------------------------------
-- Processing and meat
-- ---------------------------------------------------------------------------

create type processing_status as enum (
  'RECEIVED',
  'ANTE_MORTEM_PASSED',
  'ANTE_MORTEM_REJECTED',
  'SLAUGHTERED',
  'POST_MORTEM_PASSED',
  'POST_MORTEM_CONDEMNED',
  'PROCESSED',
  'DISPATCHED'
);

-- Halal matters commercially in this county, so it is a first-class option
-- rather than a note in a free-text field.
create type slaughter_method as enum (
  'HALAL',
  'CAPTIVE_BOLT',
  'ELECTRICAL_STUNNING'
);

create type carcass_grade as enum (
  'PRIME',
  'CHOICE',
  'STANDARD',
  'COMMERCIAL',
  'MANUFACTURING'
);

create type meat_product_type as enum (
  'WHOLE_CARCASS',
  'HALF_CARCASS',
  'PRIMAL_CUT',
  'MINCE',
  'OFFAL',
  'HIDE'
);

create type storage_condition as enum (
  'CHILLED',
  'FROZEN',
  'AMBIENT'
);

create type destination_type as enum (
  'WHOLESALER',
  'BUTCHERY',
  'MARKET',
  'EXPORT',
  'INSTITUTIONAL'
);

-- ---------------------------------------------------------------------------
-- Traceability
-- ---------------------------------------------------------------------------

create type trace_event_type as enum (
  'REGISTERED',
  'PHOTO_ADDED',
  'HEALTH_RECORD_ADDED',
  'VACCINATED',
  'TREATED',
  'VERIFIED',
  'VERIFICATION_REJECTED',
  'LISTED_FOR_SALE',
  'LISTING_UPDATED',
  'LISTING_WITHDRAWN',
  'OFFER_RECEIVED',
  'OFFER_ACCEPTED',
  'PAYMENT_CONFIRMED',
  'OWNERSHIP_TRANSFERRED',
  'PERMIT_ISSUED',
  'IN_TRANSIT',
  'RECEIVED_AT_FACILITY',
  'ANTE_MORTEM_INSPECTION',
  'SLAUGHTERED',
  'POST_MORTEM_INSPECTION',
  'MEAT_BATCH_CREATED',
  'PROCESSED',
  'DISPATCHED',
  'REPORTED_STOLEN',
  'RECOVERED',
  'DECEASED',
  'FLAGGED',
  'ARCHIVED'
);

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------

create type notification_type as enum (
  'ANIMAL_VERIFIED',
  'ANIMAL_VERIFICATION_REJECTED',
  'OFFER_RECEIVED',
  'OFFER_COUNTERED',
  'OFFER_ACCEPTED',
  'OFFER_REJECTED',
  'PAYMENT_RECEIVED',
  'PAYMENT_CONFIRMED',
  'OWNERSHIP_TRANSFERRED',
  'VACCINATION_DUE',
  'PERMIT_APPROVED',
  'PERMIT_EXPIRING',
  'ANIMAL_SCANNED',
  'ANIMAL_FLAGGED',
  'PROCESSING_UPDATE',
  'SAVED_SEARCH_MATCH',
  'ACCOUNT_VERIFICATION_RESULT',
  'READY_FOR_COLLECTION',
  'OUTBREAK_ALERT',
  'DISPUTE_RAISED',
  'DISPUTE_RESOLVED',
  'MESSAGE_RECEIVED',
  'SYSTEM_ANNOUNCEMENT'
);

create type notification_channel as enum (
  'IN_APP',
  'PUSH',
  'SMS'
);

create type notification_category as enum (
  'TRADING',
  'HEALTH',
  'SECURITY',
  'MOVEMENT',
  'PROCESSING',
  'ACCOUNT'
);
