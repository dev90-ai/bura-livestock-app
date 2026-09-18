/**
 * Species, breeds and wards — read from wherever the app is pointed.
 *
 * Registration failed with `invalid input syntax for type uuid:
 * "5pec0000-..."`. The screen was offering species from a local fixture whose
 * identifiers were invented, and `5pec` is not a UUID at all — `p` is not a hex
 * digit. Those ids were never meant to leave the device, and once registration
 * became a real insert they did.
 *
 * So the app no longer invents identifiers for anything the database owns. It
 * asks. Reference data is small, stable and cached for a day, which costs one
 * request per session and removes a whole class of defect.
 */

import { activeAdapter } from '@/api/client';
import { supabase } from '@/api/supabase/client';
import { ApiAdapterKind } from '@/config/env';
import {
  BREEDS as MOCK_BREEDS,
  SPECIES as MOCK_SPECIES,
  WARDS as MOCK_WARDS,
} from '@/api/mock/seed/index';
import { useQuery } from '@tanstack/react-query';
import type { Uuid } from '@bura/core';

export interface SpeciesOption {
  readonly id: Uuid;
  readonly key: string;
  readonly name: string;
}

export interface BreedOption {
  readonly id: Uuid;
  readonly speciesId: Uuid;
  readonly name: string;
}

export interface WardOption {
  readonly id: Uuid;
  readonly name: string;
}

export interface ReferenceData {
  readonly species: readonly SpeciesOption[];
  readonly breeds: readonly BreedOption[];
  readonly wards: readonly WardOption[];
}

export const referenceKeys = {
  all: ['reference'] as const,
};

async function fetchReference(): Promise<ReferenceData> {
  if (activeAdapter() === ApiAdapterKind.MOCK) {
    return {
      species: MOCK_SPECIES.map((s) => ({ id: s.id, key: s.key, name: s.nameEn })),
      breeds: MOCK_BREEDS.map((b) => ({ id: b.id, speciesId: b.speciesId, name: b.name })),
      wards: MOCK_WARDS.map((w) => ({ id: w.id, name: w.name })),
    };
  }

  const [species, breeds, wards] = await Promise.all([
    supabase.from('species').select('id, key, name_en').order('sort_order'),
    supabase.from('breeds').select('id, species_id, name').order('sort_order'),
    supabase.from('locations').select('id, name').eq('level', 'WARD').order('name'),
  ]);

  const failure = species.error ?? breeds.error ?? wards.error;
  if (failure !== null) throw new Error(failure.message);

  return {
    species: (species.data ?? []).map((s) => {
      const row = s as unknown as { id: string; key: string; name_en: string };
      return { id: row.id as Uuid, key: row.key, name: row.name_en };
    }),
    breeds: (breeds.data ?? []).map((b) => {
      const row = b as unknown as { id: string; species_id: string; name: string };
      return { id: row.id as Uuid, speciesId: row.species_id as Uuid, name: row.name };
    }),
    wards: (wards.data ?? []).map((w) => {
      const row = w as unknown as { id: string; name: string };
      return { id: row.id as Uuid, name: row.name };
    }),
  };
}

/**
 * Reference data, cached for the session.
 *
 * Species and wards change when the county gazettes something, which is not
 * often enough to justify refetching on every screen.
 */
export function useReference() {
  return useQuery({
    queryKey: referenceKeys.all,
    queryFn: fetchReference,
    staleTime: 24 * 60 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
  });
}
