/**
 * The processing service: the abattoir gate through to a dispatched batch.
 *
 * The inspection calls sit here rather than in a veterinary service because
 * they act on a processing record. Who may make them is the backend's
 * business, not this interface's.
 */

import type { Uuid } from '@bura/core';

export type ProcessingStatus =
  | 'RECEIVED'
  | 'ANTE_MORTEM_PASSED'
  | 'ANTE_MORTEM_REJECTED'
  | 'SLAUGHTERED'
  | 'POST_MORTEM_PASSED'
  | 'POST_MORTEM_CONDEMNED'
  | 'PROCESSED'
  | 'DISPATCHED';

export type InspectionStage = 'ANTE_MORTEM' | 'POST_MORTEM';
export type InspectionResult = 'PASS' | 'CONDITIONAL' | 'REJECT';
export type SlaughterMethod = 'HALAL' | 'CAPTIVE_BOLT' | 'ELECTRICAL_STUNNING';
export type CarcassGrade = 'PRIME' | 'CHOICE' | 'STANDARD' | 'COMMERCIAL' | 'MANUFACTURING';
export type MeatProductType =
  | 'WHOLE_CARCASS'
  | 'HALF_CARCASS'
  | 'PRIMAL_CUT'
  | 'MINCE'
  | 'OFFAL'
  | 'HIDE';
export type StorageCondition = 'CHILLED' | 'FROZEN' | 'AMBIENT';
export type DestinationType =
  | 'WHOLESALER'
  | 'BUTCHERY'
  | 'MARKET'
  | 'EXPORT'
  | 'INSTITUTIONAL';

export interface ProcessingRow {
  readonly id: Uuid;
  readonly animalId: Uuid;
  readonly animalCode: string;
  readonly speciesKey: string;
  readonly breedName: string | null;
  readonly processorId: Uuid;
  readonly processorName: string | null;
  readonly status: ProcessingStatus;
  readonly receivedAt: string;
  readonly intakeNotes: string | null;
  readonly anteMortemResult: InspectionResult | null;
  readonly anteMortemAt: string | null;
  readonly anteMortemNotes: string | null;
  readonly anteMortemOfficer: string | null;
  readonly slaughteredAt: string | null;
  readonly slaughterMethod: SlaughterMethod | null;
  readonly carcassWeightKg: number | null;
  readonly carcassGrade: CarcassGrade | null;
  readonly postMortemResult: InspectionResult | null;
  readonly postMortemAt: string | null;
  readonly postMortemNotes: string | null;
  readonly postMortemOfficer: string | null;
}

export interface MeatBatchRow {
  readonly id: Uuid;
  readonly batchCode: string;
  readonly processingRecordId: Uuid;
  readonly animalId: Uuid;
  readonly animalCode: string;
  readonly speciesKey: string;
  readonly processorId: Uuid;
  readonly processorName: string | null;
  readonly productType: MeatProductType;
  readonly weightKg: number;
  readonly storageCondition: StorageCondition;
  readonly destinationType: DestinationType | null;
  readonly destinationName: string | null;
  readonly dispatchedAt: string | null;
  readonly createdAt: string;
}

export interface ProcessingApi {
  /** Everything at the caller's facility, or the whole queue for a vet. */
  records(): Promise<readonly ProcessingRow[]>;

  /** What is waiting on a veterinary decision, either stage. */
  awaitingInspection(): Promise<readonly ProcessingRow[]>;

  batches(): Promise<readonly MeatBatchRow[]>;

  /** Processor only, and only for an animal they have bought. */
  receive(animalId: Uuid, notes: string | null): Promise<ProcessingRow>;

  /** Veterinary officer only. */
  inspect(
    processingId: Uuid,
    stage: InspectionStage,
    result: InspectionResult,
    notes: string | null,
  ): Promise<ProcessingRow>;

  /** Processor only, and only after a passed ante-mortem inspection. */
  slaughter(
    processingId: Uuid,
    method: SlaughterMethod,
    carcassWeightKg: number,
    grade: CarcassGrade | null,
  ): Promise<ProcessingRow>;

  /** Processor only, and only after a passed post-mortem inspection. */
  createBatch(input: {
    readonly processingId: Uuid;
    readonly productType: MeatProductType;
    readonly weightKg: number;
    readonly storage: StorageCondition;
    readonly destinationType: DestinationType | null;
    readonly destinationName: string | null;
  }): Promise<MeatBatchRow>;

  dispatch(
    batchId: Uuid,
    destinationType: DestinationType | null,
    destinationName: string | null,
  ): Promise<MeatBatchRow>;
}
