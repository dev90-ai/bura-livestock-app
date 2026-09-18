/**
 * `ProcessingApi` against Supabase.
 *
 * Reads go through `processing_rows` and `meat_batch_rows`, both
 * `security_invoker`: a processor sees its own facility, a veterinary officer
 * sees every facility, and the farmer who raised the animal can follow where
 * it went. That difference lives in the policies, not here.
 */

import { supabase } from './client';
import { ApiError, ApiErrorCode, type Uuid } from '@bura/core';
import type {
  CarcassGrade,
  DestinationType,
  InspectionResult,
  InspectionStage,
  MeatBatchRow,
  MeatProductType,
  ProcessingApi,
  ProcessingRow,
  ProcessingStatus,
  SlaughterMethod,
  StorageCondition,
} from '../processing';
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';

/** See the note in SupabaseLivestockApi: the generated types predate these views. */
const db = supabase as unknown as SupabaseClient;

interface ProcessingViewRow {
  id: string;
  animal_id: string;
  animal_code: string;
  species_key: string;
  breed_name: string | null;
  processor_id: string;
  processor_name: string | null;
  status: ProcessingStatus;
  received_at: string;
  intake_notes: string | null;
  ante_mortem_result: InspectionResult | null;
  ante_mortem_at: string | null;
  ante_mortem_notes: string | null;
  ante_mortem_officer: string | null;
  slaughtered_at: string | null;
  slaughter_method: SlaughterMethod | null;
  carcass_weight_kg: number | string | null;
  carcass_grade: CarcassGrade | null;
  post_mortem_result: InspectionResult | null;
  post_mortem_at: string | null;
  post_mortem_notes: string | null;
  post_mortem_officer: string | null;
}

interface BatchViewRow {
  id: string;
  batch_code: string;
  processing_record_id: string;
  animal_id: string;
  animal_code: string;
  species_key: string;
  processor_id: string;
  processor_name: string | null;
  product_type: MeatProductType;
  weight_kg: number | string;
  storage_condition: StorageCondition;
  destination_type: DestinationType | null;
  destination_name: string | null;
  dispatched_at: string | null;
  created_at: string;
}

function num(value: number | string | null): number | null {
  if (value === null) return null;
  const n = typeof value === 'number' ? value : Number.parseFloat(value);
  return Number.isFinite(n) ? n : null;
}

function toRecord(row: ProcessingViewRow): ProcessingRow {
  return {
    id: row.id as Uuid,
    animalId: row.animal_id as Uuid,
    animalCode: row.animal_code,
    speciesKey: row.species_key,
    breedName: row.breed_name,
    processorId: row.processor_id as Uuid,
    processorName: row.processor_name,
    status: row.status,
    receivedAt: row.received_at,
    intakeNotes: row.intake_notes,
    anteMortemResult: row.ante_mortem_result,
    anteMortemAt: row.ante_mortem_at,
    anteMortemNotes: row.ante_mortem_notes,
    anteMortemOfficer: row.ante_mortem_officer,
    slaughteredAt: row.slaughtered_at,
    slaughterMethod: row.slaughter_method,
    carcassWeightKg: num(row.carcass_weight_kg),
    carcassGrade: row.carcass_grade,
    postMortemResult: row.post_mortem_result,
    postMortemAt: row.post_mortem_at,
    postMortemNotes: row.post_mortem_notes,
    postMortemOfficer: row.post_mortem_officer,
  };
}

function toBatch(row: BatchViewRow): MeatBatchRow {
  return {
    id: row.id as Uuid,
    batchCode: row.batch_code,
    processingRecordId: row.processing_record_id as Uuid,
    animalId: row.animal_id as Uuid,
    animalCode: row.animal_code,
    speciesKey: row.species_key,
    processorId: row.processor_id as Uuid,
    processorName: row.processor_name,
    productType: row.product_type,
    weightKg: num(row.weight_kg) ?? 0,
    storageCondition: row.storage_condition,
    destinationType: row.destination_type,
    destinationName: row.destination_name,
    dispatchedAt: row.dispatched_at,
    createdAt: row.created_at,
  };
}

function translate(error: PostgrestError): ApiError {
  if (error.code === '42501' || error.code === 'P0001') {
    return new ApiError(ApiErrorCode.FORBIDDEN, error.message);
  }
  if (error.code === 'P0002') {
    return new ApiError(ApiErrorCode.NOT_FOUND, error.message);
  }
  if (error.code === '22023' || error.code === '23514') {
    return new ApiError(ApiErrorCode.VALIDATION_FAILED, error.message);
  }
  return new ApiError(ApiErrorCode.SERVER_ERROR, error.message, { retryable: true });
}

function firstOf<T>(data: T | T[] | null): T | null {
  if (data === null) return null;
  return Array.isArray(data) ? (data[0] ?? null) : data;
}

export class SupabaseProcessingApi implements ProcessingApi {
  async records(): Promise<readonly ProcessingRow[]> {
    const { data, error } = (await db
      .from('processing_rows')
      .select('*')
      .order('received_at', { ascending: false })) as unknown as {
      data: ProcessingViewRow[] | null;
      error: PostgrestError | null;
    };
    if (error !== null) throw translate(error);
    return (data ?? []).map(toRecord);
  }

  async awaitingInspection(): Promise<readonly ProcessingRow[]> {
    // RECEIVED wants an ante-mortem; SLAUGHTERED wants a post-mortem. Both are
    // the veterinary officer's queue at a facility.
    const { data, error } = (await db
      .from('processing_rows')
      .select('*')
      .in('status', ['RECEIVED', 'SLAUGHTERED'])
      .order('received_at', { ascending: true })) as unknown as {
      data: ProcessingViewRow[] | null;
      error: PostgrestError | null;
    };
    if (error !== null) throw translate(error);
    return (data ?? []).map(toRecord);
  }

  async batches(): Promise<readonly MeatBatchRow[]> {
    const { data, error } = (await db
      .from('meat_batch_rows')
      .select('*')
      .order('created_at', { ascending: false })) as unknown as {
      data: BatchViewRow[] | null;
      error: PostgrestError | null;
    };
    if (error !== null) throw translate(error);
    return (data ?? []).map(toBatch);
  }

  async receive(animalId: Uuid, notes: string | null): Promise<ProcessingRow> {
    const { data, error } = await db.rpc('receive_animal', {
      p_animal_id: animalId,
      p_notes: notes,
    });
    if (error !== null) throw translate(error);
    return this.rereadRecord(firstOf(data as never));
  }

  async inspect(
    processingId: Uuid,
    stage: InspectionStage,
    result: InspectionResult,
    notes: string | null,
  ): Promise<ProcessingRow> {
    const { data, error } = await db.rpc('record_inspection', {
      p_processing_id: processingId,
      p_stage: stage,
      p_result: result,
      p_notes: notes,
    });
    if (error !== null) throw translate(error);
    return this.rereadRecord(firstOf(data as never));
  }

  async slaughter(
    processingId: Uuid,
    method: SlaughterMethod,
    carcassWeightKg: number,
    grade: CarcassGrade | null,
  ): Promise<ProcessingRow> {
    const { data, error } = await db.rpc('record_slaughter', {
      p_processing_id: processingId,
      p_method: method,
      p_carcass_weight: carcassWeightKg,
      p_grade: grade,
    });
    if (error !== null) throw translate(error);
    return this.rereadRecord(firstOf(data as never));
  }

  async createBatch(input: {
    readonly processingId: Uuid;
    readonly productType: MeatProductType;
    readonly weightKg: number;
    readonly storage: StorageCondition;
    readonly destinationType: DestinationType | null;
    readonly destinationName: string | null;
  }): Promise<MeatBatchRow> {
    const { data, error } = await db.rpc('create_meat_batch', {
      p_processing_id: input.processingId,
      p_product_type: input.productType,
      p_weight_kg: input.weightKg,
      p_storage: input.storage,
      p_destination_type: input.destinationType,
      p_destination_name: input.destinationName,
    });
    if (error !== null) throw translate(error);
    return this.rereadBatch(firstOf(data as never));
  }

  async dispatch(
    batchId: Uuid,
    destinationType: DestinationType | null,
    destinationName: string | null,
  ): Promise<MeatBatchRow> {
    const { data, error } = await db.rpc('dispatch_batch', {
      p_batch_id: batchId,
      p_destination_type: destinationType,
      p_destination_name: destinationName,
    });
    if (error !== null) throw translate(error);
    return this.rereadBatch(firstOf(data as never));
  }

  /**
   * Read a record back through the view.
   *
   * The functions return the bare table row, which carries ids where a screen
   * needs an animal code and an officer's name.
   */
  private async rereadRecord(row: unknown): Promise<ProcessingRow> {
    const id = (row as { id?: string } | null)?.id;
    if (id === undefined) {
      throw new ApiError(ApiErrorCode.SERVER_ERROR, 'The record was not written.');
    }
    const all = await this.records();
    const found = all.find((r) => r.id === id);
    if (found === undefined) {
      throw new ApiError(ApiErrorCode.NOT_FOUND, 'The record could not be read back.');
    }
    return found;
  }

  private async rereadBatch(row: unknown): Promise<MeatBatchRow> {
    const id = (row as { id?: string } | null)?.id;
    if (id === undefined) {
      throw new ApiError(ApiErrorCode.SERVER_ERROR, 'The batch was not written.');
    }
    const all = await this.batches();
    const found = all.find((b) => b.id === id);
    if (found === undefined) {
      throw new ApiError(ApiErrorCode.NOT_FOUND, 'The batch could not be read back.');
    }
    return found;
  }
}
