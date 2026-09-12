/**
 * The API contract.
 *
 * This is the boundary between the application and whatever is behind it. The
 * mock adapter implements it now; the Supabase adapter implements it in phase
 * 17. Screens depend only on these interfaces, so swapping the backend changes
 * no screen code.
 *
 * Rules this file encodes:
 *
 *   - Pagination is always cursor-based. Offset pagination skips and duplicates
 *     rows when the underlying list mutates, which it constantly does here.
 *   - Every write that the offline queue may replay takes an `idempotencyKey`,
 *     so a retried registration cannot create two animals (brief 15).
 *   - Money-moving and ownership-changing calls are marked `@requiresNetwork`.
 *     They must never be queued offline (brief 15).
 *   - Nothing returns a full `Profile` for a third party. Counterparties are
 *     `PublicProfile`, which structurally cannot carry a national ID or phone.
 */

import type {
  Animal,
  AnimalDetail,
  AnimalPhoto,
  AnimalSummary,
  Breed,
  BusinessProfile,
  FarmerProfile,
  GeoPoint,
  HealthRecord,
  Listing,
  ListingSummary,
  Location,
  MeatBatch,
  MovementPermit,
  Notification,
  NotificationPreference,
  Offer,
  OwnershipRecord,
  Payment,
  ProcessingFacility,
  ProcessingRecord,
  Profile,
  PublicMeatTrace,
  PublicProfile,
  Shillings,
  Species,
  TheftReport,
  Timestamp,
  TraceEvent,
  Transaction,
  TransactionEvent,
} from '../domain/models';
import type { AnimalCode, MeatBatchCode, Uuid } from '../domain/ids';
import type {
  AnimalSex,
  AnimalStatus,
  CarcassGrade,
  DestinationType,
  HealthRecordType,
  InspectionResult,
  InspectionStage,
  Language,
  LossReason,
  MeatProductType,
  MovementPurpose,
  NotificationCategory,
  NotificationChannel,
  PhotoAngle,
  SlaughterMethod,
  StorageCondition,
  TransactionStatus,
  UserRole,
} from '../domain/enums';

/* ------------------------------------------------------------------ *
 * Shared shapes
 * ------------------------------------------------------------------ */

/** One page of a cursor-paginated list. */
export interface Page<T> {
  readonly items: readonly T[];
  /** Opaque. Pass back verbatim; never construct or parse one. */
  readonly nextCursor: string | null;
  /** Total matching rows where the backend can count cheaply. */
  readonly totalCount: number | null;
}

export interface PageRequest {
  readonly cursor?: string | null;
  /** Server clamps this; the client's number is a request, not a guarantee. */
  readonly limit?: number;
}

/**
 * Client-generated key that makes a write safe to replay.
 *
 * Generated once when the user commits the action, persisted with the queued
 * item, and reused on every retry. The server deduplicates on it, so a flaky
 * connection cannot produce two animals or two offers.
 */
export type IdempotencyKey = string;

export interface IdempotentRequest {
  readonly idempotencyKey: IdempotencyKey;
}

/* ------------------------------------------------------------------ *
 * Authentication
 * ------------------------------------------------------------------ */

export interface Session {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly expiresAt: Timestamp;
  readonly profile: Profile;
}

/**
 * The four self-service roles. ADMIN is excluded structurally, so a request
 * asking for an administrator account cannot even be constructed.
 */
export type SignUpRole = Exclude<UserRole, 'ADMIN'>;

export interface SignUpRequest {
  readonly role: SignUpRole;
  readonly fullName: string;
  readonly phone: string;
  readonly email: string | null;
  readonly password: string;
  readonly preferredLanguage: Language;
  readonly acceptedTermsAt: Timestamp;
}

export interface SignUpResult {
  readonly profileId: Uuid;
  /** Where a verification code was sent, when one was needed. */
  readonly otpChallengeId: string;
  readonly otpSentTo: string;
  /**
   * A session, when the backend confirmed the account outright.
   *
   * Whether registration needs a verification step is the backend's decision,
   * not the client's: it depends on whether a channel exists to deliver a code.
   * When a session comes back the account is already usable and the app goes
   * straight to the user's role; when it does not, the code screen follows.
   * The screen reads this rather than assuming either flow.
   */
  readonly session?: Session | null;
}

export interface VerifyOtpRequest {
  readonly challengeId: string;
  readonly code: string;
}

export interface LoginRequest {
  /** Phone or email. Phone is primary; many farmers have no email. */
  readonly identifier: string;
  readonly password: string;
}

export interface AuthDevice {
  readonly id: Uuid;
  readonly label: string;
  readonly platform: string;
  readonly lastSeenAt: Timestamp;
  readonly isCurrent: boolean;
}

export interface AuthApi {
  /**
   * Errors are deliberately generic. A distinct "no such account" response
   * would let an attacker enumerate which phone numbers are registered.
   */
  signUp(request: SignUpRequest): Promise<SignUpResult>;
  verifyOtp(request: VerifyOtpRequest): Promise<Session>;
  resendOtp(challengeId: string): Promise<{ readonly otpSentTo: string }>;
  login(request: LoginRequest): Promise<Session>;
  logout(): Promise<void>;
  refreshSession(refreshToken: string): Promise<Session>;
  getCurrentSession(): Promise<Session | null>;

  requestPasswordReset(identifier: string): Promise<void>;
  confirmPasswordReset(challengeId: string, code: string, newPassword: string): Promise<void>;

  /**
   * Confirm an email address using the code sent to it.
   *
   * Registration here is by phone, so an email is attached to the account
   * afterwards and stays unconfirmed until its owner proves they can read the
   * inbox. Password reset looks accounts up by the confirmed address, so this
   * is the step that makes reset possible for a user.
   */
  confirmEmail(email: string, code: string): Promise<Profile>;
  /** Send the confirmation code again, to the same address. */
  resendEmailConfirmation(email: string): Promise<void>;

  /** @requiresNetwork Forces re-authentication before a sensitive change. */
  reauthenticate(password: string): Promise<void>;

  listDevices(): Promise<readonly AuthDevice[]>;
  revokeDevice(deviceId: Uuid): Promise<void>;
}

/* ------------------------------------------------------------------ *
 * Profile
 * ------------------------------------------------------------------ */

export interface CompleteFarmerProfileRequest {
  readonly nationalId: string;
  readonly locationId: Uuid;
  readonly homestead: GeoPoint | null;
  readonly primarySpeciesId: Uuid | null;
  readonly declaredHerdSize: number | null;
}

export interface CompleteBusinessProfileRequest {
  readonly businessName: string;
  readonly licenceNumber: string;
  readonly kraPin: string;
  readonly businessType: BusinessProfile['businessType'];
  readonly locationId: Uuid;
  readonly facilityAddress: string | null;
}

export interface ProfileApi {
  getMyProfile(): Promise<Profile>;
  getFarmerProfile(): Promise<FarmerProfile | null>;
  getBusinessProfile(): Promise<BusinessProfile | null>;

  completeFarmerProfile(request: CompleteFarmerProfileRequest): Promise<FarmerProfile>;
  completeBusinessProfile(request: CompleteBusinessProfileRequest): Promise<BusinessProfile>;

  updateBasicProfile(patch: {
    readonly fullName?: string;
    readonly email?: string | null;
    readonly preferredLanguage?: Language;
    readonly avatarUrl?: string | null;
  }): Promise<Profile>;

  /** A counterparty, never the full record. */
  getPublicProfile(profileId: Uuid): Promise<PublicProfile>;

  uploadDocument(
    documentType: string,
    fileUri: string,
    request: IdempotentRequest,
  ): Promise<{ readonly documentId: Uuid }>;
}

/* ------------------------------------------------------------------ *
 * Reference data
 * ------------------------------------------------------------------ */

/**
 * Cached aggressively and refreshed on connect (brief 15). Every method here
 * must be safe to serve from a stale local copy.
 */
export interface ReferenceApi {
  listSpecies(): Promise<readonly Species[]>;
  listBreeds(speciesId?: Uuid): Promise<readonly Breed[]>;
  listLocations(parentId?: Uuid | null): Promise<readonly Location[]>;
  /** Everything needed to seed the offline cache in one call. */
  getReferenceBundle(): Promise<{
    readonly species: readonly Species[];
    readonly breeds: readonly Breed[];
    readonly locations: readonly Location[];
    readonly version: string;
  }>;
}

/* ------------------------------------------------------------------ *
 * Animals
 * ------------------------------------------------------------------ */

export interface RegisterAnimalRequest extends IdempotentRequest {
  readonly speciesId: Uuid;
  readonly breedId: Uuid | null;
  readonly sex: AnimalSex;
  readonly dateOfBirth: string | null;
  readonly estimatedAgeMonths: number | null;
  readonly ageSource: Animal['ageSource'];
  readonly weightKg: number | null;
  readonly colourMarkings: string | null;
  readonly distinguishingFeatures: string | null;
  readonly locationId: Uuid;
  readonly registeredAt: GeoPoint | null;
}

/**
 * Batch registration -- a herd of goats entered in one flow (brief 3.1).
 * `count` animals are created sharing `template`, each getting its own code.
 */
export interface RegisterAnimalBatchRequest extends IdempotentRequest {
  readonly template: Omit<RegisterAnimalRequest, 'idempotencyKey'>;
  readonly count: number;
}

export interface AnimalFilter {
  readonly speciesId?: Uuid;
  readonly breedId?: Uuid;
  readonly sex?: AnimalSex;
  readonly status?: readonly AnimalStatus[];
  readonly search?: string;
  readonly sort?: 'RECENT' | 'CODE' | 'WEIGHT' | 'AGE';
}

export interface AnimalApi {
  listMyAnimals(filter: AnimalFilter, page: PageRequest): Promise<Page<AnimalSummary>>;
  getAnimal(animalId: Uuid): Promise<AnimalDetail>;
  getAnimalByCode(code: AnimalCode): Promise<AnimalDetail>;

  /** Queueable offline. Server mints the code and the QR signature. */
  registerAnimal(request: RegisterAnimalRequest): Promise<AnimalDetail>;
  registerAnimalBatch(
    request: RegisterAnimalBatchRequest,
  ): Promise<{ readonly animals: readonly AnimalSummary[] }>;

  /** Identity fields are rejected once the animal is verified. */
  updateAnimal(
    animalId: Uuid,
    patch: Partial<
      Pick<Animal, 'weightKg' | 'colourMarkings' | 'distinguishingFeatures' | 'locationId'>
    >,
  ): Promise<AnimalDetail>;

  addPhoto(
    animalId: Uuid,
    photo: { readonly angle: PhotoAngle; readonly fileUri: string; readonly isPrimary: boolean },
    request: IdempotentRequest,
  ): Promise<AnimalPhoto>;
  removePhoto(photoId: Uuid): Promise<void>;

  requestVerification(animalId: Uuid, request: IdempotentRequest): Promise<void>;

  reportLoss(
    animalId: Uuid,
    input: {
      readonly reason: LossReason;
      readonly occurredAt: Timestamp;
      readonly notes: string | null;
      readonly evidenceUris: readonly string[];
    },
    request: IdempotentRequest,
  ): Promise<void>;

  getOwnershipHistory(animalId: Uuid): Promise<readonly OwnershipRecord[]>;

  /** Print-ready tag sheet, up to 24 tags (brief 6). Returns a signed URL. */
  generateTagSheet(animalIds: readonly Uuid[]): Promise<{ readonly pdfUrl: string }>;
}

/* ------------------------------------------------------------------ *
 * QR and scanning
 * ------------------------------------------------------------------ */

/**
 * The scan result.
 *
 * The API decides what a scanner may see, not the UI (brief 6). A buyer
 * scanning someone else's animal gets a redacted variant of this shape with
 * `owner` masked and no management actions -- the redaction happens server-side,
 * so a patched client cannot reveal more.
 */
export interface ScanResult {
  readonly subject: 'ANIMAL';
  readonly animal: AnimalDetail;
  /** Actions the server has authorised for this scanner. */
  readonly permittedActions: readonly ScanAction[];
  /** Present and prominent when the animal is flagged or stolen. */
  readonly alert: ScanAlert | null;
  /** Trace history, already redacted for this viewer. */
  readonly trace: readonly TraceEvent[];
}

export const ScanAction = {
  VIEW_FULL_RECORD: 'VIEW_FULL_RECORD',
  MANAGE_ANIMAL: 'MANAGE_ANIMAL',
  LIST_FOR_SALE: 'LIST_FOR_SALE',
  MAKE_OFFER: 'MAKE_OFFER',
  CONFIRM_RECEIPT: 'CONFIRM_RECEIPT',
  RECORD_INSPECTION: 'RECORD_INSPECTION',
  RECORD_SLAUGHTER: 'RECORD_SLAUGHTER',
  VERIFY_HEALTH: 'VERIFY_HEALTH',
  ISSUE_PERMIT: 'ISSUE_PERMIT',
  REPORT_STOLEN: 'REPORT_STOLEN',
  VIEW_AUDIT: 'VIEW_AUDIT',
} as const;
export type ScanAction = (typeof ScanAction)[keyof typeof ScanAction];

export interface ScanAlert {
  readonly severity: 'DANGER' | 'WARNING';
  readonly titleKey: string;
  readonly bodyKey: string;
}

export interface ScanApi {
  /**
   * @requiresNetwork Always live (brief 8, rule 12). A cached scan answer could
   * mask a theft flag raised minutes ago, which is precisely the case this
   * feature exists to catch.
   *
   * Validates the HMAC server-side, resolves the animal, decides visibility
   * from the caller's role and relationship, and writes the scan log.
   */
  resolveScan(input: {
    readonly payload: string;
    readonly location: GeoPoint | null;
  }): Promise<ScanResult>;

  /** Manual-entry fallback for a damaged tag. Same authorisation rules. */
  resolveByCode(input: {
    readonly code: AnimalCode;
    readonly location: GeoPoint | null;
  }): Promise<ScanResult>;
}

/* ------------------------------------------------------------------ *
 * Traceability
 * ------------------------------------------------------------------ */

export interface TraceApi {
  /** Redacted per viewer. There is deliberately no write counterpart: events
   *  are appended by the database as part of the action's own transaction. */
  getAnimalTrace(animalId: Uuid, page: PageRequest): Promise<Page<TraceEvent>>;
  getMeatBatchTrace(batchCode: MeatBatchCode): Promise<readonly TraceEvent[]>;
}

/** Unauthenticated. Backs the consumer-facing meat label scan (brief 9). */
export interface PublicApi {
  getPublicMeatTrace(batchCode: MeatBatchCode): Promise<PublicMeatTrace>;
}

/* ------------------------------------------------------------------ *
 * Health
 * ------------------------------------------------------------------ */

export interface AddHealthRecordRequest extends IdempotentRequest {
  readonly animalId: Uuid;
  readonly recordType: HealthRecordType;
  readonly occurredAt: Timestamp;
  readonly description: string;
  readonly medicineName: string | null;
  readonly dosage: string | null;
  readonly withdrawalDays: number | null;
  readonly administeredBy: string | null;
  readonly nextDueAt: Timestamp | null;
  readonly attachmentUris: readonly string[];
}

export interface HealthApi {
  listHealthRecords(animalId: Uuid, page: PageRequest): Promise<Page<HealthRecord>>;
  addHealthRecord(request: AddHealthRecordRequest): Promise<HealthRecord>;
  listUpcomingVaccinations(page: PageRequest): Promise<Page<HealthRecord>>;
}

/* ------------------------------------------------------------------ *
 * Marketplace
 * ------------------------------------------------------------------ */

export interface MarketplaceFilter {
  readonly search?: string;
  readonly speciesId?: Uuid;
  readonly breedId?: Uuid;
  readonly sex?: AnimalSex;
  readonly minAgeMonths?: number;
  readonly maxAgeMonths?: number;
  readonly minWeightKg?: number;
  readonly maxWeightKg?: number;
  readonly locationId?: Uuid;
  readonly maxDistanceKm?: number;
  readonly minPrice?: Shillings;
  readonly maxPrice?: Shillings;
  readonly verifiedOnly?: boolean;
  readonly sort?: 'RECENT' | 'PRICE_ASC' | 'PRICE_DESC' | 'WEIGHT' | 'AGE' | 'DISTANCE';
}

export interface SavedSearch {
  readonly id: Uuid;
  readonly name: string;
  readonly filter: MarketplaceFilter;
  readonly alertsEnabled: boolean;
  readonly createdAt: Timestamp;
  readonly lastMatchedAt: Timestamp | null;
}

export interface CreateListingRequest extends IdempotentRequest {
  readonly animalId: Uuid;
  readonly askingPrice: Shillings;
  readonly isNegotiable: boolean;
  readonly description: string | null;
  readonly expiresAt: Timestamp | null;
}

export interface MarketplaceApi {
  searchListings(
    filter: MarketplaceFilter,
    page: PageRequest,
    viewerLocation?: GeoPoint | null,
  ): Promise<Page<ListingSummary>>;
  getListing(listingId: Uuid): Promise<{
    readonly listing: Listing;
    readonly animal: AnimalDetail;
    readonly seller: PublicProfile;
  }>;

  createListing(request: CreateListingRequest): Promise<Listing>;
  updateListing(
    listingId: Uuid,
    patch: Partial<Pick<Listing, 'askingPrice' | 'isNegotiable' | 'description'>>,
  ): Promise<Listing>;
  withdrawListing(listingId: Uuid): Promise<void>;
  renewListing(listingId: Uuid): Promise<Listing>;
  listMyListings(page: PageRequest): Promise<Page<ListingSummary>>;

  saveListing(listingId: Uuid): Promise<void>;
  unsaveListing(listingId: Uuid): Promise<void>;
  listSavedListings(page: PageRequest): Promise<Page<ListingSummary>>;

  createSavedSearch(name: string, filter: MarketplaceFilter): Promise<SavedSearch>;
  listSavedSearches(): Promise<readonly SavedSearch[]>;
  deleteSavedSearch(searchId: Uuid): Promise<void>;

  /** Side-by-side comparison of up to three animals (brief 8). */
  compareListings(listingIds: readonly Uuid[]): Promise<readonly ListingSummary[]>;
}

/* ------------------------------------------------------------------ *
 * Offers and transactions
 * ------------------------------------------------------------------ */

export interface MakeOfferRequest extends IdempotentRequest {
  readonly listingId: Uuid;
  readonly amount: Shillings;
  readonly message: string | null;
}

export interface TradeApi {
  /** @requiresNetwork Never queued: an offer commits the buyer to a price. */
  makeOffer(request: MakeOfferRequest): Promise<Offer>;
  counterOffer(offerId: Uuid, amount: Shillings, message: string | null): Promise<Offer>;
  /** Accepting automatically rejects competing offers (brief 8, rule 5). */
  acceptOffer(offerId: Uuid): Promise<Transaction>;
  rejectOffer(offerId: Uuid, reason: string | null): Promise<Offer>;
  withdrawOffer(offerId: Uuid): Promise<Offer>;

  listOffersForListing(listingId: Uuid, page: PageRequest): Promise<Page<Offer>>;
  listMyOffers(page: PageRequest): Promise<Page<Offer>>;
  listReceivedOffers(page: PageRequest): Promise<Page<Offer>>;

  getTransaction(transactionId: Uuid): Promise<Transaction>;
  listMyTransactions(page: PageRequest): Promise<Page<Transaction>>;
  getTransactionEvents(transactionId: Uuid): Promise<readonly TransactionEvent[]>;

  /**
   * @requiresNetwork The only legal way to move a transaction. The server
   * re-derives the machine and rejects anything illegal, whatever the client
   * believed (brief 8).
   */
  transitionTransaction(
    transactionId: Uuid,
    to: TransactionStatus,
    note: string | null,
  ): Promise<Transaction>;

  /** @requiresNetwork Initiates the STK push from an Edge Function. */
  initiatePayment(
    transactionId: Uuid,
    payerPhone: string,
  ): Promise<{ readonly checkoutRequestId: string }>;
  getPayment(transactionId: Uuid): Promise<Payment | null>;

  /** @requiresNetwork Releases escrow to the seller. */
  confirmReceipt(transactionId: Uuid): Promise<Transaction>;

  rateCounterparty(
    transactionId: Uuid,
    rating: number,
    comment: string | null,
  ): Promise<void>;

  getOwnershipCertificate(transactionId: Uuid): Promise<{ readonly pdfUrl: string }>;
}

/* ------------------------------------------------------------------ *
 * Movement permits and anti-theft
 * ------------------------------------------------------------------ */

export interface RequestPermitRequest extends IdempotentRequest {
  readonly animalIds: readonly Uuid[];
  readonly originLocationId: Uuid;
  readonly destinationLocationId: Uuid;
  readonly routeDescription: string | null;
  readonly purpose: MovementPurpose;
  readonly requestedFor: string;
}

export interface PermitApi {
  requestPermit(request: RequestPermitRequest): Promise<MovementPermit>;
  listMyPermits(page: PageRequest): Promise<Page<MovementPermit>>;
  getPermit(permitId: Uuid): Promise<MovementPermit>;
  /** Checkpoint verification of a scanned permit code. */
  verifyPermit(qrPayload: string): Promise<MovementPermit>;
  getPermitDocument(permitId: Uuid): Promise<{ readonly pdfUrl: string }>;
}

export interface ReportTheftRequest extends IdempotentRequest {
  readonly animalId: Uuid;
  readonly occurredAt: Timestamp;
  readonly lastSeenLocationId: Uuid | null;
  readonly description: string;
  readonly policeAbstractNumber: string | null;
  readonly evidenceUris: readonly string[];
}

export interface TheftApi {
  /** Flags the animal immediately; any later scan shows a danger state. */
  reportTheft(request: ReportTheftRequest): Promise<TheftReport>;
  listMyTheftReports(page: PageRequest): Promise<Page<TheftReport>>;
  getTheftReport(reportId: Uuid): Promise<TheftReport>;
  /** Clearing a flag needs administrator approval; the incident is retained. */
  requestRecovery(reportId: Uuid, notes: string): Promise<TheftReport>;
}

/* ------------------------------------------------------------------ *
 * Processing
 * ------------------------------------------------------------------ */

export interface RecordArrivalRequest extends IdempotentRequest {
  readonly animalId: Uuid;
  readonly facilityId: Uuid;
  readonly receivedAt: Timestamp;
  readonly location: GeoPoint | null;
  readonly liveWeightKg: number | null;
}

export interface RecordInspectionRequest extends IdempotentRequest {
  readonly processingRecordId: Uuid;
  readonly stage: InspectionStage;
  readonly result: InspectionResult;
  readonly inspectorName: string;
  readonly inspectorLicence: string | null;
  readonly notes: string | null;
  readonly photoUris: readonly string[];
}

export interface RecordSlaughterRequest extends IdempotentRequest {
  readonly processingRecordId: Uuid;
  readonly slaughteredAt: Timestamp;
  readonly method: SlaughterMethod;
  readonly operator: string;
  readonly carcassWeightKg: number;
  readonly carcassGrade: CarcassGrade | null;
}

export interface CreateMeatBatchRequest extends IdempotentRequest {
  readonly processingRecordId: Uuid;
  readonly productType: MeatProductType;
  readonly processedWeightKg: number;
  /** Suffix for a carcass split into several batches, e.g. `A`. */
  readonly splitSuffix: string | null;
  readonly packagedAt: Timestamp;
  readonly storageCondition: StorageCondition;
  readonly storageTemperatureC: number | null;
  readonly expiresAt: string;
}

export interface YieldStats {
  readonly averageLiveWeightKg: number;
  readonly averageCarcassWeightKg: number;
  readonly averageProcessedWeightKg: number;
  readonly averageYieldPercent: number;
  readonly sampleSize: number;
}

export interface ProcessingApi {
  listFacilities(): Promise<readonly ProcessingFacility[]>;
  createFacility(
    input: Omit<ProcessingFacility, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ): Promise<ProcessingFacility>;

  recordArrival(request: RecordArrivalRequest): Promise<ProcessingRecord>;
  recordInspection(request: RecordInspectionRequest): Promise<ProcessingRecord>;
  /** Rejected if a veterinary withdrawal period has not elapsed (brief 10). */
  recordSlaughter(request: RecordSlaughterRequest): Promise<ProcessingRecord>;

  /** Rejected without a valid slaughter record (brief 8, rule 8). */
  createMeatBatch(request: CreateMeatBatchRequest): Promise<MeatBatch>;
  listMeatBatches(page: PageRequest): Promise<Page<MeatBatch>>;
  getMeatBatch(batchId: Uuid): Promise<MeatBatch>;
  dispatchBatch(
    batchId: Uuid,
    destination: { readonly type: DestinationType; readonly name: string },
  ): Promise<MeatBatch>;

  listProcessingRecords(page: PageRequest): Promise<Page<ProcessingRecord>>;
  getYieldStats(filter: {
    readonly facilityId?: Uuid;
    readonly speciesId?: Uuid;
    readonly breedId?: Uuid;
  }): Promise<YieldStats>;

  generateBatchLabel(batchId: Uuid): Promise<{ readonly pdfUrl: string }>;
}

/* ------------------------------------------------------------------ *
 * Notifications
 * ------------------------------------------------------------------ */

export interface NotificationApi {
  list(page: PageRequest, unreadOnly?: boolean): Promise<Page<Notification>>;
  getUnreadCount(): Promise<number>;
  markRead(notificationIds: readonly Uuid[]): Promise<void>;
  markAllRead(): Promise<void>;

  getPreferences(): Promise<readonly NotificationPreference[]>;
  setPreference(
    category: NotificationCategory,
    channels: readonly NotificationChannel[],
  ): Promise<void>;

  registerPushToken(token: string, platform: string): Promise<void>;
}

/* ------------------------------------------------------------------ *
 * Dashboard
 * ------------------------------------------------------------------ */

export interface FarmerDashboard {
  readonly totalAnimals: number;
  readonly bySpecies: readonly { readonly speciesKey: string; readonly count: number }[];
  readonly availableForSale: number;
  readonly sold: number;
  readonly pendingOffers: number;
  readonly pendingVerifications: number;
  readonly earningsThisMonth: Shillings;
  readonly recentAnimals: readonly AnimalSummary[];
  readonly alerts: readonly DashboardAlert[];
}

export interface BuyerDashboard {
  readonly activeOffers: number;
  readonly purchasedAnimals: number;
  readonly awaitingCollection: number;
  readonly inProcessing: number;
  readonly batchesCreated: number;
  readonly spendThisMonth: Shillings;
  readonly savedSearchMatches: number;
  readonly alerts: readonly DashboardAlert[];
}

export interface DashboardAlert {
  readonly id: string;
  readonly severity: 'INFO' | 'WARNING' | 'DANGER';
  readonly titleKey: string;
  readonly params: Readonly<Record<string, string | number>>;
  readonly deepLink: string | null;
}

export interface DashboardApi {
  getFarmerDashboard(): Promise<FarmerDashboard>;
  getBuyerDashboard(): Promise<BuyerDashboard>;
}

/* ------------------------------------------------------------------ *
 * The composed client
 * ------------------------------------------------------------------ */

/**
 * Everything the app can ask of a backend.
 *
 * `createApiClient` returns one of these. Which implementation it returns is
 * decided by configuration, and nothing above this line knows the difference.
 */
export interface BuraApi {
  readonly auth: AuthApi;
  readonly profile: ProfileApi;
  readonly reference: ReferenceApi;
  readonly animals: AnimalApi;
  readonly scan: ScanApi;
  readonly trace: TraceApi;
  readonly health: HealthApi;
  readonly marketplace: MarketplaceApi;
  readonly trade: TradeApi;
  readonly permits: PermitApi;
  readonly theft: TheftApi;
  readonly processing: ProcessingApi;
  readonly notifications: NotificationApi;
  readonly dashboard: DashboardApi;
  readonly publicTrace: PublicApi;
}
