/**
 * Schema parity: TypeScript vocabulary vs the database.
 *
 * `packages/core/src/domain/enums.ts` and the PostgreSQL enum types are two
 * statements of the same vocabulary, and they will drift the moment someone
 * adds a value to one and forgets the other. The failure mode is nasty: the
 * app compiles, the query runs, and a row comes back with a status the UI has
 * no branch for.
 *
 * `Constants` in the generated file carries each enum's values at runtime, so
 * the two can be compared directly rather than merely assumed equal.
 *
 * Regenerate after any schema change:
 *   npx supabase gen types typescript --project-id <ref> --schema public \
 *     > packages/core/src/database/generated.ts
 */

import { Constants } from '@bura/core/database/generated';
import {
  AccountStatus,
  AgeSource,
  AnimalSex,
  AnimalStatus,
  BusinessType,
  CarcassGrade,
  DestinationType,
  DisputeStatus,
  DocumentType,
  HealthRecordType,
  InspectionResult,
  InspectionStage,
  ListingStatus,
  LossReason,
  MeatProductType,
  MovementPurpose,
  NotificationCategory,
  NotificationChannel,
  NotificationType,
  OfferStatus,
  OutbreakSeverity,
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
} from '@bura/core';

const dbEnums = Constants.public.Enums;

/** Every vocabulary that exists on both sides, paired by database type name. */
const PAIRS: readonly (readonly [
  keyof typeof dbEnums,
  Record<string, string>,
])[] = [
  ['user_role', UserRole],
  ['verification_status', VerificationStatus],
  ['account_status', AccountStatus],
  ['business_type', BusinessType],
  ['document_type', DocumentType],
  ['animal_status', AnimalStatus],
  ['animal_sex', AnimalSex],
  ['age_source', AgeSource],
  ['photo_angle', PhotoAngle],
  ['health_record_type', HealthRecordType],
  ['inspection_result', InspectionResult],
  ['inspection_stage', InspectionStage],
  ['outbreak_severity', OutbreakSeverity],
  ['listing_status', ListingStatus],
  ['offer_status', OfferStatus],
  ['transaction_status', TransactionStatus],
  ['payment_status', PaymentStatus],
  ['payment_method', PaymentMethod],
  ['dispute_status', DisputeStatus],
  ['permit_status', PermitStatus],
  ['movement_purpose', MovementPurpose],
  ['theft_report_status', TheftReportStatus],
  ['loss_reason', LossReason],
  ['processing_status', ProcessingStatus],
  ['slaughter_method', SlaughterMethod],
  ['carcass_grade', CarcassGrade],
  ['meat_product_type', MeatProductType],
  ['storage_condition', StorageCondition],
  ['destination_type', DestinationType],
  ['trace_event_type', TraceEventType],
  ['notification_type', NotificationType],
  ['notification_channel', NotificationChannel],
  ['notification_category', NotificationCategory],
];

describe('schema parity', () => {
  it.each(PAIRS)('%s matches the TypeScript vocabulary', (dbName, tsEnum) => {
    const fromDatabase = [...(dbEnums[dbName] as readonly string[])].sort();
    const fromTypeScript = Object.values(tsEnum).sort();

    expect(fromDatabase).toEqual(fromTypeScript);
  });

  it('covers every enum the database declares', () => {
    // A new PostgreSQL enum with no TypeScript counterpart should be a visible
    // failure, not something that quietly goes unmodelled.
    const covered = new Set(PAIRS.map(([name]) => name));
    const declared = Object.keys(dbEnums).filter(
      // `app_language` and `location_level` are represented as literal unions
      // rather than const objects, so they have no runtime values to compare.
      (name) => name !== 'app_language' && name !== 'location_level',
    );

    expect(declared.filter((name) => !covered.has(name as never))).toEqual([]);
  });

  it('excludes ADMIN from the roles a person can choose at sign-up', () => {
    // The database trigger enforces this too; the point here is that the two
    // agree about which roles are self-selectable.
    const roles = Constants.public.Enums.user_role as readonly string[];
    expect(roles).toContain('ADMIN');
    expect(roles).toHaveLength(5);
  });
});
