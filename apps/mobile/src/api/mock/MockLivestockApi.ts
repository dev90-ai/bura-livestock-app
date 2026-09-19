/**
 * `LivestockApi` backed by the seeded demo world.
 *
 * Keeps the adapter switch meaningful: the app still runs, and still
 * demonstrates every screen, with no backend at all. Verification and listing
 * mutate the in-memory rows, so the Farmer → Vet → Trader chain can be walked
 * through offline exactly as it behaves against Supabase.
 *
 * State lives at module scope, so a reload resets the demo — which is what you
 * want when rehearsing.
 */

import { ALL_ANIMALS, animalsOf, registerAnimal } from './db';
import { demoOwnerId } from './identity';
import { BREEDS, SPECIES_BY_KEY } from './seed/reference';
import type { SeededAnimal } from './seed/animals';
import { useSessionStore } from '@/stores/session';
import {
  AnimalStatus,
  ApiError,
  ApiErrorCode,
  VerificationStatus,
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

/** Changes made during this session, keyed by animal id. */
const overrides = new Map<string, Partial<SeededAnimal>>();
const trace = new Map<string, TraceEvent[]>();
const health = new Map<string, HealthRecordRow[]>();

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function viewerName(): string {
  return useSessionStore.getState().profile?.fullName ?? 'You';
}

function apply(animal: SeededAnimal): LivestockRow {
  const patch = overrides.get(animal.id) ?? {};
  const merged = { ...animal, ...patch };

  return {
    id: merged.id,
    code: merged.code,
    ownerId: merged.ownerId,
    ownerName: null,
    ownerRole: null,
    speciesKey: merged.speciesKey,
    breedName: merged.breedName,
    sex: merged.sex,
    status: merged.status,
    verificationStatus: merged.verificationStatus,
    estimatedAgeMonths: merged.estimatedAgeMonths,
    weightKg: merged.weightKg,
    primaryPhotoUrl: merged.primaryPhotoUrl,
    wardName: merged.wardName,
    locationId: merged.locationId,
    colourMarkings: merged.colourMarkings,
    distinguishingFeatures: merged.distinguishingFeatures,
    askingPrice: merged.askingPrice,
    registeredAt: merged.registeredAt,
    verifiedAt: null,
    // The mock has no transactions, so nothing is ever spoken for.
    saleAgreed: false,
  };
}

function everything(): SeededAnimal[] {
  const mine = animalsOf(demoOwnerId(useSessionStore.getState().profile));
  // `animalsOf` includes anything registered this session; union with the herd.
  const seen = new Set(ALL_ANIMALS.map((a) => a.id));
  return [...mine.filter((a) => !seen.has(a.id)), ...ALL_ANIMALS];
}

function find(animalId: Uuid): SeededAnimal | undefined {
  return everything().find((a) => a.id === animalId);
}

function record(animalId: string, eventType: string): void {
  const list = trace.get(animalId) ?? [];
  list.unshift({
    id: `trace-${animalId}-${list.length}` as Uuid,
    eventType,
    actorName: viewerName(),
    occurredAt: new Date().toISOString(),
    step: list.length + 1,
  });
  trace.set(animalId, list);
}

export class MockLivestockApi implements LivestockApi {
  async myAnimals(): Promise<readonly LivestockRow[]> {
    await delay(150);
    const owner = demoOwnerId(useSessionStore.getState().profile);
    return animalsOf(owner).map(apply);
  }

  async allAnimals(): Promise<readonly LivestockRow[]> {
    await delay(150);
    return everything().map(apply);
  }

  async marketplace(): Promise<readonly LivestockRow[]> {
    await delay(150);
    return everything()
      .map(apply)
      .filter(
        (a) =>
          a.status === AnimalStatus.AVAILABLE_FOR_SALE ||
          a.status === AnimalStatus.OFFER_PENDING,
      );
  }

  async awaitingVerification(): Promise<readonly LivestockRow[]> {
    await delay(150);
    return everything()
      .map(apply)
      .filter(
        (a) =>
          a.verificationStatus === VerificationStatus.UNVERIFIED ||
          a.verificationStatus === VerificationStatus.PENDING,
      );
  }

  async byCode(code: string): Promise<LivestockRow | null> {
    await delay(120);
    const wanted = code.trim().toUpperCase();
    const hit = everything().find((a) => a.code === wanted);
    return hit === undefined ? null : apply(hit);
  }

  async register(input: RegisterAnimalInput): Promise<LivestockRow> {
    await delay(300);

    const species = Object.values(SPECIES_BY_KEY).find((s) => s.id === input.speciesId);
    if (species === undefined) {
      throw new ApiError(ApiErrorCode.VALIDATION_FAILED, 'Unknown species');
    }

    const created = registerAnimal({
      ownerId: demoOwnerId(useSessionStore.getState().profile),
      speciesKey: species.key,
      breedId: (input.breedId ?? BREEDS[0]?.id) as Uuid,
      sex: input.sex,
      estimatedAgeMonths: input.estimatedAgeMonths,
      weightKg: input.weightKg,
      colourMarkings: input.colourMarkings,
      distinguishingFeatures: input.distinguishingFeatures,
      locationId: input.locationId,
    });

    record(created.id, 'REGISTERED');
    return apply(created);
  }

  async verify(animalId: Uuid, passed: boolean, notes: string | null): Promise<LivestockRow> {
    await delay(250);

    const animal = find(animalId);
    if (animal === undefined) {
      throw new ApiError(ApiErrorCode.NOT_FOUND, 'No such animal');
    }

    overrides.set(animalId, {
      ...(overrides.get(animalId) ?? {}),
      verificationStatus: passed ? VerificationStatus.VERIFIED : VerificationStatus.REJECTED,
      status: passed
        ? animal.status === AnimalStatus.REGISTERED
          ? AnimalStatus.VERIFIED
          : animal.status
        : AnimalStatus.FLAGGED,
    });

    const records = health.get(animalId) ?? [];
    records.unshift({
      id: `health-${animalId}-${records.length}` as Uuid,
      recordType: 'ROUTINE_EXAMINATION',
      result: passed ? 'PASS' : 'REJECT',
      notes,
      officerName: viewerName(),
      performedAt: new Date().toISOString(),
    });
    health.set(animalId, records);

    record(animalId, passed ? 'VERIFIED' : 'VERIFICATION_REJECTED');
    return apply({ ...animal, ...(overrides.get(animalId) ?? {}) });
  }

  async setListing(
    animalId: Uuid,
    list: boolean,
    askingPrice: number | null,
  ): Promise<LivestockRow> {
    await delay(250);

    const animal = find(animalId);
    if (animal === undefined) {
      throw new ApiError(ApiErrorCode.NOT_FOUND, 'No such animal');
    }

    const current = { ...animal, ...(overrides.get(animalId) ?? {}) };

    // The same rule the database enforces, so the mock cannot demonstrate a
    // flow the real backend would refuse.
    if (list && current.verificationStatus !== VerificationStatus.VERIFIED) {
      throw new ApiError(
        ApiErrorCode.FORBIDDEN,
        'This animal must be verified by a veterinary officer before it can be listed',
      );
    }

    overrides.set(animalId, {
      ...(overrides.get(animalId) ?? {}),
      status: list ? AnimalStatus.AVAILABLE_FOR_SALE : AnimalStatus.VERIFIED,
      askingPrice: list ? askingPrice : null,
    });

    record(animalId, list ? 'LISTED_FOR_SALE' : 'LISTING_WITHDRAWN');
    return apply({ ...animal, ...(overrides.get(animalId) ?? {}) });
  }

  async traceOf(animalId: Uuid): Promise<readonly TraceEvent[]> {
    await delay(120);
    const existing = trace.get(animalId);
    if (existing !== undefined) return existing;

    const animal = find(animalId);
    if (animal === undefined) return [];

    return [
      {
        id: `trace-${animalId}-seed` as Uuid,
        eventType: 'REGISTERED',
        actorName: null,
        occurredAt: animal.registeredAt,
        step: 1,
      },
    ];
  }

  async recentActivity(limit = 8): Promise<readonly ActivityItem[]> {
    await delay(120);

    // Only what has actually happened in this session. A fresh account has
    // no history, and inventing one would be the very thing this replaced.
    const items: ActivityItem[] = [];
    for (const [animalId, events] of trace.entries()) {
      const animal = find(animalId as Uuid);
      for (const event of events) {
        items.push({
          id: event.id,
          eventType: event.eventType,
          animalCode: animal?.code ?? null,
          actorName: event.actorName,
          // An activity feed needs a time; the trail is where it may be absent.
          occurredAt: event.occurredAt ?? animal?.registeredAt ?? new Date().toISOString(),
        });
      }
    }

    return items
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
      .slice(0, limit);
  }

  async healthOf(animalId: Uuid): Promise<readonly HealthRecordRow[]> {
    await delay(120);
    return health.get(animalId) ?? [];
  }
}
