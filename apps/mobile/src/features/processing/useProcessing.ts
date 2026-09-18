/**
 * Processing queries and mutations.
 *
 * Same shape as `useTrading`. Every stage changes both the facility record and
 * the animal, so each mutation invalidates the livestock tree too.
 */

import { api } from '@/api/client';
import { livestockKeys } from '@/features/livestock/useLivestock';
import { useProfile } from '@/stores/session';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CarcassGrade,
  DestinationType,
  InspectionResult,
  InspectionStage,
  MeatBatchRow,
  MeatProductType,
  ProcessingRow,
  SlaughterMethod,
  StorageCondition,
} from '@/api/processing';
import type { Uuid } from '@bura/core';

export const processingKeys = {
  all: ['processing'] as const,
  records: ['processing', 'records'] as const,
  awaiting: ['processing', 'awaiting'] as const,
  batches: ['processing', 'batches'] as const,
};

const STALE = 15_000;

function useSignedIn() {
  return useProfile() !== null;
}

export function useProcessingRecords() {
  const enabled = useSignedIn();
  return useQuery({
    queryKey: processingKeys.records,
    queryFn: () => api.processing.records(),
    enabled,
    staleTime: STALE,
  });
}

/** The veterinary queue at the facilities: ante mortem and post mortem alike. */
export function useAwaitingInspection() {
  const enabled = useSignedIn();
  return useQuery({
    queryKey: processingKeys.awaiting,
    queryFn: () => api.processing.awaitingInspection(),
    enabled,
    staleTime: STALE,
  });
}

export function useMeatBatches() {
  const enabled = useSignedIn();
  return useQuery({
    queryKey: processingKeys.batches,
    queryFn: () => api.processing.batches(),
    enabled,
    staleTime: STALE,
  });
}

function useRefreshAll() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: processingKeys.all });
    void queryClient.invalidateQueries({ queryKey: livestockKeys.all });
  };
}

export function useReceiveAnimal() {
  const refresh = useRefreshAll();
  return useMutation<ProcessingRow, Error, { animalId: Uuid; notes: string | null }>({
    mutationFn: ({ animalId, notes }) => api.processing.receive(animalId, notes),
    onSuccess: refresh,
  });
}

export function useRecordInspection() {
  const refresh = useRefreshAll();
  return useMutation<
    ProcessingRow,
    Error,
    { processingId: Uuid; stage: InspectionStage; result: InspectionResult; notes: string | null }
  >({
    mutationFn: ({ processingId, stage, result, notes }) =>
      api.processing.inspect(processingId, stage, result, notes),
    onSuccess: refresh,
  });
}

export function useRecordSlaughter() {
  const refresh = useRefreshAll();
  return useMutation<
    ProcessingRow,
    Error,
    { processingId: Uuid; method: SlaughterMethod; carcassWeightKg: number; grade: CarcassGrade | null }
  >({
    mutationFn: ({ processingId, method, carcassWeightKg, grade }) =>
      api.processing.slaughter(processingId, method, carcassWeightKg, grade),
    onSuccess: refresh,
  });
}

export function useCreateBatch() {
  const refresh = useRefreshAll();
  return useMutation<
    MeatBatchRow,
    Error,
    {
      processingId: Uuid;
      productType: MeatProductType;
      weightKg: number;
      storage: StorageCondition;
      destinationType: DestinationType | null;
      destinationName: string | null;
    }
  >({
    mutationFn: (input) => api.processing.createBatch(input),
    onSuccess: refresh,
  });
}

export function useDispatchBatch() {
  const refresh = useRefreshAll();
  return useMutation<
    MeatBatchRow,
    Error,
    { batchId: Uuid; destinationType: DestinationType | null; destinationName: string | null }
  >({
    mutationFn: ({ batchId, destinationType, destinationName }) =>
      api.processing.dispatch(batchId, destinationType, destinationName),
    onSuccess: refresh,
  });
}

/**
 * What has to happen next to this carcass, and whose job it is.
 *
 * The stage order is a database rule; this is the same order phrased for a
 * screen, so a processor is never offered a button the backend would refuse.
 */
export function nextStageFor(record: ProcessingRow): {
  label: string;
  actor: 'PROCESSOR' | 'VET' | 'NONE';
} {
  switch (record.status) {
    case 'RECEIVED':
      return { label: 'Ante-mortem inspection', actor: 'VET' };
    case 'ANTE_MORTEM_PASSED':
      return { label: 'Ready for slaughter', actor: 'PROCESSOR' };
    case 'ANTE_MORTEM_REJECTED':
      return { label: 'Rejected at ante mortem', actor: 'NONE' };
    case 'SLAUGHTERED':
      return { label: 'Post-mortem inspection', actor: 'VET' };
    case 'POST_MORTEM_PASSED':
      return { label: 'Ready for batching', actor: 'PROCESSOR' };
    case 'POST_MORTEM_CONDEMNED':
      return { label: 'Condemned at post mortem', actor: 'NONE' };
    case 'PROCESSED':
      return { label: 'Ready for dispatch', actor: 'PROCESSOR' };
    case 'DISPATCHED':
      return { label: 'Dispatched', actor: 'NONE' };
  }
}
