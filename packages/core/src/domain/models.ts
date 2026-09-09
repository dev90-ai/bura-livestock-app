/**
 * Entity models.
 *
 * These are the shapes the API returns and the UI renders. When Supabase lands,
 * `supabase gen types typescript` produces row types and these become derived
 * views over them -- the schema stays the single source of truth, and any drift
 * surfaces as a type error rather than a runtime bug.
 *
 * Two conventions throughout:
 *
 *   - Timestamps are ISO 8601 strings, never `Date`. They cross a JSON boundary
 *     and get persisted in the offline cache; a `Date` would not survive either.
 *   - Money is an integer count of KSh. No floats anywhere near a price.
 */

import type {
  AccountStatus,
  AgeSource,
  AnimalSex,
  AnimalStatus,
  BusinessType,
  CarcassGrade,
  DestinationType,
  DocumentType,
  HealthRecordType,
  InspectionResult,
  InspectionStage,
  Language,
  ListingStatus,
  LossReason,
  MeatProductType,
  MovementPurpose,
  NotificationCategory,
  NotificationChannel,
  NotificationType,
  OfferStatus,
  PaymentMethod,
  PaymentStatus,
  PermitStatus,
  PhotoAngle,
  ProcessingStatus,
  SlaughterMethod,
  StorageCondition,
  TheftReportStatus,
  TraceEventType,
  TransactionStatus,
  UserRole,
  VerificationStatus,
} from './enums';
import type { AnimalCode, MeatBatchCode, Uuid } from './ids';

/** An amount in Kenyan shillings, stored as a whole number of shillings. */
export type Shillings = number;

/** ISO 8601 timestamp, e.g. `2026-09-09T07:14:22.000Z`. */
export type Timestamp = string;

/** ISO 8601 calendar date with no time component, e.g. `2026-09-09`. */
export type IsoDate = string;

/** Fields every persisted row carries. */
export interface Auditable {
  readonly createdAt: Timestamp;
  readonly updatedAt: Timestamp;
}

/** A point captured in the field. Accuracy is metres, when the device reports it. */
export interface GeoPoint {
  readonly latitude: number;
  readonly longitude: number;
  readonly accuracyMeters: number | null;
  readonly capturedAt: Timestamp;
}

/* ------------------------------------------------------------------ *
 * Reference data
 * ------------------------------------------------------------------ */

export interface Species {
  readonly id: Uuid;
  readonly key: string;
  readonly code: string;
  readonly nameEn: string;
  readonly nameSw: string;
  readonly icon: string;
  readonly sortOrder: number;
}

export interface Breed {
  readonly id: Uuid;
  readonly speciesId: Uuid;
  readonly name: string;
  readonly isIndigenous: boolean;
  readonly sortOrder: number;
}

/** Administrative hierarchy: county > sub-county > ward > village. */
export const LocationLevel = {
  COUNTY: 'COUNTY',
  SUB_COUNTY: 'SUB_COUNTY',
  WARD: 'WARD',
  VILLAGE: 'VILLAGE',
} as const;
export type LocationLevel = (typeof LocationLevel)[keyof typeof LocationLevel];

export interface Location {
  readonly id: Uuid;
  readonly parentId: Uuid | null;
  readonly level: LocationLevel;
  readonly name: string;
  /** Centroid, used to seed the map and compute listing distance. */
  readonly centroid: { latitude: number; longitude: number } | null;
}

/** A location resolved to its full ancestry, for display in one line. */
export interface LocationPath {
  readonly county: string;
  readonly subCounty: string | null;
  readonly ward: string | null;
  readonly village: string | null;
}

/* ------------------------------------------------------------------ *
 * Identity
 * ------------------------------------------------------------------ */

export interface Profile extends Auditable {
  readonly id: Uuid;
  readonly role: UserRole;
  readonly fullName: string;
  /** E.164, e.g. `+254712345678`. */
  readonly phone: string;
  readonly email: string | null;
  readonly avatarUrl: string | null;
  readonly accountStatus: AccountStatus;
  readonly verificationStatus: VerificationStatus;
  readonly phoneVerifiedAt: Timestamp | null;
  readonly emailVerifiedAt: Timestamp | null;
  readonly preferredLanguage: Language;
  readonly locationId: Uuid | null;
  readonly locationPath: LocationPath | null;
  /** Aggregate of received ratings, null until the first rating lands. */
  readonly averageRating: number | null;
  readonly completedTransactions: number;
}

/**
 * The subset of a profile that a counterparty may see.
 *
 * The API returns this -- never a full `Profile` -- to anyone who is not the
 * owner or an administrator. National ID and phone are absent by construction,
 * not merely hidden by the UI (brief 13).
 */
export interface PublicProfile {
  readonly id: Uuid;
  readonly role: UserRole;
  /** Masked for scans and public traces, e.g. `A. Ochieng`. */
  readonly displayName: string;
  readonly avatarUrl: string | null;
  readonly verificationStatus: VerificationStatus;
  readonly averageRating: number | null;
  readonly completedTransactions: number;
  readonly memberSince: Timestamp;
  /** Ward-level only. Never the homestead GPS. */
  readonly wardName: string | null;
}

export interface FarmerProfile extends Auditable {
  readonly profileId: Uuid;
  /** Visible only to the owner and to administrators. */
  readonly nationalId: string;
  readonly homestead: GeoPoint | null;
  readonly primarySpeciesId: Uuid | null;
  readonly declaredHerdSize: number | null;
}

/**
 * A veterinary officer's professional credentials.
 *
 * The registration number is what makes an inspection legally meaningful, so it
 * is verified by the county before the officer can clear any animal.
 */
export interface VetProfile extends Auditable {
  readonly profileId: Uuid;
  /** Kenya Veterinary Board registration number. */
  readonly registrationNumber: string;
  readonly practiceLicenceNumber: string | null;
  /** Wards this officer is authorised to inspect in. */
  readonly assignedLocationIds: readonly Uuid[];
  readonly inspectionsCompleted: number;
}

export interface BusinessProfile extends Auditable {
  readonly profileId: Uuid;
  readonly businessName: string;
  readonly licenceNumber: string;
  readonly kraPin: string;
  readonly businessType: BusinessType;
  readonly locationId: Uuid | null;
  readonly facilityAddress: string | null;
  /**
   * Ceiling on offers while unverified (brief 8, rule 7). Null once verified.
   */
  readonly unverifiedOfferCeiling: Shillings | null;
}

export interface UserDocument extends Auditable {
  readonly id: Uuid;
  readonly profileId: Uuid;
  readonly documentType: DocumentType;
  /** Signed, short-lived. Never a public bucket URL. */
  readonly fileUrl: string;
  readonly status: VerificationStatus;
  readonly reviewedBy: Uuid | null;
  readonly reviewedAt: Timestamp | null;
  readonly rejectionReason: string | null;
}

/* ------------------------------------------------------------------ *
 * Animal
 * ------------------------------------------------------------------ */

export interface AnimalPhoto {
  readonly id: Uuid;
  readonly animalId: Uuid;
  readonly angle: PhotoAngle;
  readonly url: string;
  readonly thumbnailUrl: string | null;
  readonly isPrimary: boolean;
  readonly capturedAt: Timestamp;
  /** Present only while an offline-queued upload has not completed. */
  readonly localUri?: string;
}

export interface AnimalQrCode {
  readonly id: Uuid;
  readonly animalId: Uuid;
  /** The full scannable string, e.g. `BLV1:COW-000125:8f3a2b`. */
  readonly payload: string;
  readonly isActive: boolean;
  readonly issuedAt: Timestamp;
  /** Set when a tag is replaced; the old code is archived, never deleted. */
  readonly revokedAt: Timestamp | null;
  readonly revokedReason: string | null;
}

export interface Animal extends Auditable {
  readonly id: Uuid;
  /** Immutable once issued (brief 8, rule 1). */
  readonly code: AnimalCode;
  readonly ownerId: Uuid;
  readonly speciesId: Uuid;
  readonly breedId: Uuid | null;
  readonly sex: AnimalSex;
  readonly status: AnimalStatus;

  readonly dateOfBirth: IsoDate | null;
  readonly estimatedAgeMonths: number | null;
  readonly ageSource: AgeSource;

  readonly weightKg: number | null;
  readonly weightRecordedAt: Timestamp | null;
  readonly colourMarkings: string | null;
  readonly distinguishingFeatures: string | null;

  readonly locationId: Uuid | null;
  readonly registeredAt: GeoPoint | null;

  readonly verificationStatus: VerificationStatus;
  readonly verifiedAt: Timestamp | null;
  readonly verifiedBy: Uuid | null;

  /** End of any active veterinary withdrawal period (brief 10). */
  readonly withdrawalUntil: Timestamp | null;

  readonly isFlagged: boolean;
  readonly flagReason: string | null;

  readonly deceasedAt: Timestamp | null;
  readonly lossReason: LossReason | null;

  /** Soft delete. A row is never physically removed (brief 8, rule 9). */
  readonly archivedAt: Timestamp | null;
}

/** An animal joined to everything a detail screen needs in one round trip. */
export interface AnimalDetail extends Animal {
  readonly species: Species;
  readonly breed: Breed | null;
  readonly locationPath: LocationPath | null;
  readonly photos: readonly AnimalPhoto[];
  readonly activeQrCode: AnimalQrCode | null;
  readonly owner: PublicProfile;
  readonly hasApprovedPermit: boolean;
  readonly activeListingId: Uuid | null;
}

/** The compact row a list or grid renders. Cheap to fetch and to cache. */
export interface AnimalSummary {
  readonly id: Uuid;
  readonly code: AnimalCode;
  readonly speciesKey: string;
  readonly breedName: string | null;
  readonly sex: AnimalSex;
  readonly status: AnimalStatus;
  readonly verificationStatus: VerificationStatus;
  readonly estimatedAgeMonths: number | null;
  readonly weightKg: number | null;
  readonly primaryPhotoUrl: string | null;
  readonly wardName: string | null;
  /** Set while the record is still sitting in the offline write queue. */
  readonly pendingSync?: boolean;
}

export interface OwnershipRecord {
  readonly id: Uuid;
  readonly animalId: Uuid;
  readonly ownerId: Uuid;
  readonly ownerName: string;
  readonly acquiredAt: Timestamp;
  readonly relinquishedAt: Timestamp | null;
  /** Null for the original registration. */
  readonly transactionId: Uuid | null;
}

/* ------------------------------------------------------------------ *
 * Traceability
 * ------------------------------------------------------------------ */

/**
 * An append-only trace event (brief 7).
 *
 * There is no update or delete counterpart anywhere in the API surface, and the
 * corresponding grants are revoked in the database. Immutability is the whole
 * point of the record.
 */
export interface TraceEvent {
  readonly id: Uuid;
  readonly animalId: Uuid;
  readonly eventType: TraceEventType;
  readonly occurredAt: Timestamp;
  /** Masked according to the viewer's permission (brief 6). */
  readonly actorName: string;
  readonly actorRole: UserRole;
  readonly actorId: Uuid | null;
  readonly location: GeoPoint | null;
  /** Event-specific payload. Shape varies by `eventType`. */
  readonly metadata: Readonly<Record<string, unknown>>;
  readonly relatedEntityType: string | null;
  readonly relatedEntityId: Uuid | null;
}

export interface QrScanLog {
  readonly id: Uuid;
  readonly animalId: Uuid | null;
  readonly scannedPayload: string;
  readonly scannedBy: Uuid | null;
  readonly scannedAt: Timestamp;
  readonly location: GeoPoint | null;
  readonly outcome: string;
}

/* ------------------------------------------------------------------ *
 * Health
 * ------------------------------------------------------------------ */

export interface HealthRecord extends Auditable {
  readonly id: Uuid;
  readonly animalId: Uuid;
  readonly recordType: HealthRecordType;
  readonly occurredAt: Timestamp;
  readonly description: string;
  readonly medicineName: string | null;
  readonly dosage: string | null;
  /** Days after treatment during which the animal may not enter the food chain. */
  readonly withdrawalDays: number | null;
  readonly withdrawalUntil: Timestamp | null;
  readonly administeredBy: string | null;
  readonly vetOfficerId: Uuid | null;
  readonly attachmentUrls: readonly string[];
  readonly nextDueAt: Timestamp | null;
}

/* ------------------------------------------------------------------ *
 * Marketplace
 * ------------------------------------------------------------------ */

export interface Listing extends Auditable {
  readonly id: Uuid;
  readonly animalId: Uuid;
  readonly sellerId: Uuid;
  readonly askingPrice: Shillings;
  readonly isNegotiable: boolean;
  readonly description: string | null;
  readonly status: ListingStatus;
  readonly publishedAt: Timestamp | null;
  /** Listings expire so the marketplace does not fill with stale stock. */
  readonly expiresAt: Timestamp | null;
  readonly viewCount: number;
  readonly offerCount: number;
}

/** The card the marketplace grid renders. */
export interface ListingSummary {
  readonly id: Uuid;
  readonly animalId: Uuid;
  readonly animalCode: AnimalCode;
  readonly speciesKey: string;
  readonly breedName: string | null;
  readonly sex: AnimalSex;
  readonly estimatedAgeMonths: number | null;
  readonly weightKg: number | null;
  readonly askingPrice: Shillings;
  readonly isNegotiable: boolean;
  readonly primaryPhotoUrl: string | null;
  readonly wardName: string | null;
  /** Null unless the viewer granted location permission. */
  readonly distanceKm: number | null;
  readonly isVerified: boolean;
  readonly status: ListingStatus;
  readonly publishedAt: Timestamp | null;
  readonly sellerRating: number | null;
}

export interface Offer extends Auditable {
  readonly id: Uuid;
  readonly listingId: Uuid;
  readonly animalId: Uuid;
  readonly buyerId: Uuid;
  readonly sellerId: Uuid;
  readonly amount: Shillings;
  readonly status: OfferStatus;
  readonly message: string | null;
  /** Set when this offer is a counter to an earlier one. */
  readonly counterToOfferId: Uuid | null;
  readonly expiresAt: Timestamp | null;
  readonly respondedAt: Timestamp | null;
}

export interface Transaction extends Auditable {
  readonly id: Uuid;
  readonly reference: string;
  readonly animalId: Uuid;
  readonly listingId: Uuid;
  readonly sellerId: Uuid;
  readonly buyerId: Uuid;
  readonly acceptedOfferId: Uuid;
  readonly initialOfferAmount: Shillings;
  readonly finalAmount: Shillings;
  readonly platformFee: Shillings;
  readonly status: TransactionStatus;
  readonly sellerConfirmedAt: Timestamp | null;
  readonly buyerConfirmedAt: Timestamp | null;
  readonly completedAt: Timestamp | null;
  readonly certificateUrl: string | null;
}

export interface TransactionEvent {
  readonly id: Uuid;
  readonly transactionId: Uuid;
  readonly fromStatus: TransactionStatus | null;
  readonly toStatus: TransactionStatus;
  readonly actorId: Uuid | null;
  readonly actorRole: UserRole | null;
  readonly occurredAt: Timestamp;
  readonly note: string | null;
}

export interface Payment extends Auditable {
  readonly id: Uuid;
  readonly transactionId: Uuid;
  readonly method: PaymentMethod;
  readonly amount: Shillings;
  readonly status: PaymentStatus;
  /** M-Pesa receipt, present only after a confirmed Daraja callback. */
  readonly mpesaReceipt: string | null;
  readonly checkoutRequestId: string | null;
  readonly payerPhone: string;
  readonly failureReason: string | null;
  readonly heldUntil: Timestamp | null;
  readonly releasedAt: Timestamp | null;
}

/* ------------------------------------------------------------------ *
 * Movement and enforcement
 * ------------------------------------------------------------------ */

export interface MovementPermit extends Auditable {
  readonly id: Uuid;
  readonly code: string;
  readonly requestedBy: Uuid;
  readonly animalIds: readonly Uuid[];
  readonly originLocationId: Uuid;
  readonly destinationLocationId: Uuid;
  readonly routeDescription: string | null;
  readonly purpose: MovementPurpose;
  readonly status: PermitStatus;
  readonly requestedFor: IsoDate;
  readonly approvedBy: Uuid | null;
  readonly approvedAt: Timestamp | null;
  readonly conditions: string | null;
  readonly rejectionReason: string | null;
  readonly expiresAt: Timestamp | null;
  /** Scannable permit code, for checkpoint verification. */
  readonly qrPayload: string | null;
}

export interface TheftReport extends Auditable {
  readonly id: Uuid;
  readonly animalId: Uuid;
  readonly reportedBy: Uuid;
  readonly status: TheftReportStatus;
  readonly occurredAt: Timestamp;
  readonly lastSeenLocationId: Uuid | null;
  readonly description: string;
  readonly policeAbstractNumber: string | null;
  readonly evidenceUrls: readonly string[];
  readonly recoveredAt: Timestamp | null;
  readonly clearedBy: Uuid | null;
}

/* ------------------------------------------------------------------ *
 * Processing and meat
 * ------------------------------------------------------------------ */

export interface ProcessingFacility extends Auditable {
  readonly id: Uuid;
  readonly ownerId: Uuid;
  readonly name: string;
  readonly licenceNumber: string;
  readonly locationId: Uuid;
  readonly address: string | null;
  readonly coordinates: { latitude: number; longitude: number } | null;
  readonly isActive: boolean;
}

export interface Inspection {
  readonly id: Uuid;
  readonly processingRecordId: Uuid;
  readonly stage: InspectionStage;
  readonly result: InspectionResult;
  readonly inspectorName: string;
  readonly inspectorLicence: string | null;
  readonly inspectedAt: Timestamp;
  readonly notes: string | null;
  readonly photoUrls: readonly string[];
  readonly certificateUrl: string | null;
}

export interface ProcessingRecord extends Auditable {
  readonly id: Uuid;
  readonly animalId: Uuid;
  readonly facilityId: Uuid;
  readonly status: ProcessingStatus;

  readonly receivedAt: Timestamp;
  readonly receivedLocation: GeoPoint | null;
  readonly receivedBy: Uuid;
  /** Weight at arrival, the denominator of the yield calculation. */
  readonly liveWeightKg: number | null;

  readonly slaughteredAt: Timestamp | null;
  readonly slaughterMethod: SlaughterMethod | null;
  readonly slaughterOperator: string | null;

  readonly carcassWeightKg: number | null;
  readonly carcassGrade: CarcassGrade | null;
}

export interface MeatBatch extends Auditable {
  readonly id: Uuid;
  readonly code: MeatBatchCode;
  /** Non-nullable: a batch cannot exist without a source animal (rule 8). */
  readonly animalId: Uuid;
  readonly processingRecordId: Uuid;
  readonly facilityId: Uuid;
  readonly productType: MeatProductType;
  readonly processedWeightKg: number;
  /** Computed: processed / live. Persisted so historical yields stay stable. */
  readonly yieldPercent: number | null;
  readonly packagedAt: Timestamp;
  readonly storageCondition: StorageCondition;
  readonly storageTemperatureC: number | null;
  readonly expiresAt: IsoDate;
  readonly inspectionCertificateUrl: string | null;
  readonly destinationType: DestinationType | null;
  readonly destinationName: string | null;
  readonly dispatchedAt: Timestamp | null;
  readonly qrPayload: string;
}

/**
 * What an unauthenticated consumer sees when they scan a meat label (brief 9).
 *
 * Deliberately minimal. No names, no prices, no contact details, no GPS -- only
 * enough to answer "where did this meat come from, and was it inspected?".
 */
export interface PublicMeatTrace {
  readonly batchCode: MeatBatchCode;
  readonly speciesName: string;
  readonly breedName: string | null;
  readonly countyName: string;
  readonly wardName: string;
  /** Opaque farm reference, never the farmer's name. */
  readonly farmReference: string;
  readonly animalWasVerified: boolean;
  readonly anteMortemResult: InspectionResult | null;
  readonly postMortemResult: InspectionResult | null;
  readonly slaughteredOn: IsoDate | null;
  readonly processingFacilityName: string;
  readonly packagedOn: IsoDate;
  readonly expiresOn: IsoDate;
  readonly journey: readonly PublicTraceStep[];
}

export interface PublicTraceStep {
  readonly labelKey: string;
  readonly occurredOn: IsoDate;
  readonly locationName: string | null;
}

/* ------------------------------------------------------------------ *
 * Notifications
 * ------------------------------------------------------------------ */

export interface Notification {
  readonly id: Uuid;
  readonly profileId: Uuid;
  readonly notificationType: NotificationType;
  readonly category: NotificationCategory;
  readonly titleKey: string;
  readonly bodyKey: string;
  readonly params: Readonly<Record<string, string | number>>;
  readonly readAt: Timestamp | null;
  readonly createdAt: Timestamp;
  readonly deepLink: string | null;
}

export interface NotificationPreference {
  readonly profileId: Uuid;
  readonly category: NotificationCategory;
  readonly channels: readonly NotificationChannel[];
}
