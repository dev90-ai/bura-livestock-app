/**
 * `LivestockApi` against Supabase.
 *
 * Reads go through the `animal_rows` view, which joins species, breed, ward and
 * owner so a list is one request rather than one per row. The view is declared
 * `security_invoker`, so it carries the caller's own row level security — a
 * farmer sees their herd, a veterinary officer sees the county, a trader sees
 * what is listed. None of that is filtered here, deliberately: filtering in the
 * client would imply the filter is what protects the data.
 *
 * Writes go through database functions rather than UPDATE statements, because
 * each act must be recorded in the traceability trail in the same transaction.
 */

import { supabase } from './client';
import {
  ApiError,
  ApiErrorCode,
  type AnimalSummary,
  type Uuid,
} from '@bura/core';
import type {
  ActivityItem,
  HealthRecordRow,
  LivestockApi,
  LivestockRow,
  RegisterAnimalInput,
  TraceEvent,
} from '../livestock';
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';

/**
 * A handle for relations the generated types do not know about yet.
 *
 * `animal_rows` and the functions below were added after the last type
 * generation, and regenerating needs either Docker or a Management API token —
 * neither of which is available in every environment this builds in. Narrowing
 * the escape hatch to this one constant keeps the rest of the file checked, and
 * every row that comes back is asserted against `ViewRow` immediately.
 *
 * Delete this the moment the types are regenerated.
 */
const db = supabase as unknown as SupabaseClient;

interface ViewRow {
  id: string;
  code: string;
  owner_id: string;
  species_key: string;
  breed_name: string | null;
  sex: AnimalSummary['sex'];
  status: AnimalSummary['status'];
  verification_status: AnimalSummary['verificationStatus'];
  estimated_age_months: number | null;
  weight_kg: number | string | null;
  colour_markings: string | null;
  distinguishing_features: string | null;
  primary_photo_url: string | null;
  asking_price: number | string | null;
  location_id: string | null;
  ward_name: string | null;
  verified_at: string | null;
  registered_at: string;
  owner_name: string | null;
  owner_role: string | null;
  sale_agreed: boolean | null;
}

const COLUMNS =
  'id, code, owner_id, species_key, breed_name, sex, status, verification_status,' +
  ' estimated_age_months, weight_kg, colour_markings, distinguishing_features,' +
  ' primary_photo_url, asking_price, location_id, ward_name, verified_at,' +
  ' registered_at, owner_name, owner_role, sale_agreed';

/** Postgres numerics arrive as strings; a price rendered as "17500.00" is wrong. */
function num(value: number | string | null): number | null {
  if (value === null) return null;
  const n = typeof value === 'number' ? value : Number.parseFloat(value);
  return Number.isFinite(n) ? n : null;
}

function toRow(row: ViewRow): LivestockRow {
  return {
    id: row.id as Uuid,
    code: row.code as AnimalSummary['code'],
    ownerId: row.owner_id as Uuid,
    ownerName: row.owner_name,
    ownerRole: row.owner_role,
    speciesKey: row.species_key,
    breedName: row.breed_name,
    sex: row.sex,
    status: row.status,
    verificationStatus: row.verification_status,
    estimatedAgeMonths: row.estimated_age_months,
    weightKg: num(row.weight_kg),
    primaryPhotoUrl: row.primary_photo_url,
    wardName: row.ward_name,
    locationId: (row.location_id as Uuid | null) ?? null,
    colourMarkings: row.colour_markings,
    distinguishingFeatures: row.distinguishing_features,
    askingPrice: num(row.asking_price),
    registeredAt: row.registered_at,
    verifiedAt: row.verified_at,
    saleAgreed: row.sale_agreed === true,
  };
}

function translate(error: PostgrestError): ApiError {
  const message = error.message;

  // The functions raise 42501 for "you are not allowed to do this", with a
  // message written for the person reading it.
  if (error.code === '42501' || error.code === 'P0001') {
    return new ApiError(ApiErrorCode.FORBIDDEN, message);
  }
  if (error.code === 'P0002') {
    return new ApiError(ApiErrorCode.NOT_FOUND, message);
  }
  if (error.code === '22023' || error.code === '23514') {
    return new ApiError(ApiErrorCode.VALIDATION_FAILED, message);
  }
  // The one-live-sale-per-animal index. Two sellers accepting at the same
  // instant still race, and the index decides; this is what the loser reads.
  if (error.code === '23505' && message.includes('transactions_one_live_per_animal')) {
    return new ApiError(
      ApiErrorCode.CONFLICT,
      'This animal is already sold. Another offer on it was accepted first.',
    );
  }
  return new ApiError(ApiErrorCode.SERVER_ERROR, message, { retryable: true });
}

/** An RPC returning `animals` may arrive as a row or a single-element array. */
function firstOf<T>(data: T | T[] | null): T | null {
  if (data === null) return null;
  return Array.isArray(data) ? (data[0] ?? null) : data;
}

export class SupabaseLivestockApi implements LivestockApi {
  private async query(
    build: (q: ReturnType<SupabaseClient['from']>) => unknown,
  ): Promise<readonly LivestockRow[]> {
    const { data, error } = (await build(
      db.from('animal_rows'),
    )) as unknown as { data: ViewRow[] | null; error: PostgrestError | null };

    if (error !== null) throw translate(error);
    return (data ?? []).map(toRow);
  }

  async myAnimals(): Promise<readonly LivestockRow[]> {
    const { data } = await supabase.auth.getUser();
    const me = data.user?.id;
    if (me === undefined) return [];

    // Scoped by owner because "mine" is a narrower question than "what may I
    // see" — a veterinary officer may see the county but owns none of it.
    return this.query((q) =>
      q.select(COLUMNS).eq('owner_id', me).order('registered_at', { ascending: false }),
    );
  }

  async allAnimals(): Promise<readonly LivestockRow[]> {
    return this.query((q) => q.select(COLUMNS).order('registered_at', { ascending: false }));
  }

  async marketplace(): Promise<readonly LivestockRow[]> {
    return this.query((q) =>
      q
        .select(COLUMNS)
        .in('status', ['AVAILABLE_FOR_SALE', 'OFFER_PENDING'])
        .order('registered_at', { ascending: false }),
    );
  }

  async awaitingVerification(): Promise<readonly LivestockRow[]> {
    return this.query((q) =>
      q
        .select(COLUMNS)
        .in('verification_status', ['UNVERIFIED', 'PENDING'])
        .order('registered_at', { ascending: true }),
    );
  }

  async byCode(code: string): Promise<LivestockRow | null> {
    const { data, error } = await db
      .from('animal_rows')
      .select(COLUMNS)
      .eq('code', code.trim().toUpperCase())
      .maybeSingle();

    if (error !== null) throw translate(error);
    return data === null ? null : toRow(data as unknown as ViewRow);
  }

  async register(input: RegisterAnimalInput): Promise<LivestockRow> {
    const { data, error } = await db.rpc('register_animal', {
      p_species_id: input.speciesId,
      p_breed_id: input.breedId,
      p_sex: input.sex,
      p_estimated_age_months: input.estimatedAgeMonths,
      p_weight_kg: input.weightKg,
      p_colour_markings: input.colourMarkings,
      p_distinguishing_features: input.distinguishingFeatures,
      p_location_id: input.locationId,
    });

    if (error !== null) throw translate(error);

    const created = firstOf(data as never);
    if (created === null) {
      throw new ApiError(ApiErrorCode.SERVER_ERROR, 'Registration returned no animal');
    }

    // The function returns the raw table row; re-read through the view so the
    // caller gets the joined names the lists expect.
    const row = await this.byCode((created as { code: string }).code);
    if (row === null) {
      throw new ApiError(ApiErrorCode.SERVER_ERROR, 'Registered animal could not be read back');
    }
    return row;
  }

  async verify(animalId: Uuid, passed: boolean, notes: string | null): Promise<LivestockRow> {
    const { data, error } = await db.rpc('verify_animal', {
      p_animal_id: animalId,
      p_passed: passed,
      p_notes: notes,
    });

    if (error !== null) throw translate(error);

    const updated = firstOf(data as never);
    const row =
      updated === null ? null : await this.byCode((updated as { code: string }).code);
    if (row === null) {
      throw new ApiError(ApiErrorCode.SERVER_ERROR, 'Verification returned no animal');
    }
    return row;
  }

  async setListing(
    animalId: Uuid,
    list: boolean,
    askingPrice: number | null,
  ): Promise<LivestockRow> {
    const { data, error } = await db.rpc('set_animal_listing', {
      p_animal_id: animalId,
      p_list: list,
      p_asking_price: askingPrice,
    });

    if (error !== null) throw translate(error);

    const updated = firstOf(data as never);
    const row =
      updated === null ? null : await this.byCode((updated as { code: string }).code);
    if (row === null) {
      throw new ApiError(ApiErrorCode.SERVER_ERROR, 'Listing returned no animal');
    }
    return row;
  }

  async traceOf(animalId: Uuid): Promise<readonly TraceEvent[]> {
    /*
     * Through the function, never the table.
     *
     * Row level security can hide rows but cannot blank a column, and `detail`
     * is where the prices are. The function redacts per caller: the parties and
     * the county office see everything, a buyer inspecting an animal before
     * committing money sees what happened to it and in what order.
     */
    const { data, error } = await db.rpc('animal_trail', { p_animal_id: animalId });

    if (error !== null) throw translate(error);

    return ((data ?? []) as unknown as {
      id: string;
      event_type: string;
      actor_name: string | null;
      occurred_at: string | null;
      step: number | string;
    }[]).map((row) => ({
      id: row.id as Uuid,
      eventType: row.event_type,
      actorName: row.actor_name,
      occurredAt: row.occurred_at,
      step: typeof row.step === 'number' ? row.step : Number.parseInt(row.step, 10),
    }));
  }

  async recentActivity(limit = 8): Promise<readonly ActivityItem[]> {
    // Row level security on traceability_events follows the animal, so this
    // returns a farmer's own activity, a veterinary officer's county-wide view,
    // and nothing at all on a fresh account — which is the correct answer.
    const { data, error } = await db
      .from('traceability_events')
      .select(
        'id, event_type, occurred_at, animals:animal_id (code), profiles:actor_id (full_name)',
      )
      .order('occurred_at', { ascending: false })
      .limit(limit);

    if (error !== null) throw translate(error);

    return (data ?? []).map((row) => {
      const typed = row as unknown as {
        id: string;
        event_type: string;
        occurred_at: string;
        animals: { code: string } | null;
        profiles: { full_name: string } | null;
      };
      return {
        id: typed.id as Uuid,
        eventType: typed.event_type,
        animalCode: typed.animals?.code ?? null,
        actorName: typed.profiles?.full_name ?? null,
        occurredAt: typed.occurred_at,
      };
    });
  }

  async healthOf(animalId: Uuid): Promise<readonly HealthRecordRow[]> {
    const { data, error } = await db
      .from('health_records')
      .select('id, record_type, result, notes, performed_at, profiles:officer_id (full_name)')
      .eq('animal_id', animalId)
      .order('performed_at', { ascending: false });

    if (error !== null) throw translate(error);

    return (data ?? []).map((row) => {
      const typed = row as unknown as {
        id: string;
        record_type: string;
        result: string | null;
        notes: string | null;
        performed_at: string;
        profiles: { full_name: string } | null;
      };
      return {
        id: typed.id as Uuid,
        recordType: typed.record_type,
        result: typed.result,
        notes: typed.notes,
        officerName: typed.profiles?.full_name ?? null,
        performedAt: typed.performed_at,
      };
    });
  }
}
