/**
 * The number a seller wants their money sent to.
 *
 * On its own table rather than on `profiles`, because every signed-in user can
 * read every profile row — that is deliberate and safe only while nothing
 * sensitive lives there. A payout number is a bank detail, so it follows the
 * national ID and the KRA PIN onto a table of its own.
 *
 * Read from the database rather than the session store: the store holds a
 * snapshot taken at sign-in, and a number saved here must be readable again
 * the moment the screen reopens.
 */

import { supabase } from '@/api/supabase/client';
import { activeAdapter } from '@/api/client';
import { ApiAdapterKind } from '@/config/env';
import { useProfile } from '@/stores/session';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export const payoutKeys = {
  all: ['payout'] as const,
  mine: ['payout', 'mine'] as const,
};

export function usePayoutPhone() {
  const profile = useProfile();

  return useQuery({
    queryKey: payoutKeys.mine,
    queryFn: async (): Promise<string | null> => {
      if (activeAdapter() === ApiAdapterKind.MOCK) return null;

      const { data, error } = await supabase
        .from('payout_details' as never)
        .select('phone')
        .eq('profile_id', profile?.id ?? '')
        .maybeSingle();

      if (error !== null) throw new Error(error.message);
      return (data as { phone?: string | null } | null)?.phone ?? null;
    },
    enabled: profile !== null,
    staleTime: 60_000,
  });
}

export function useSetPayoutPhone() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string | null>({
    mutationFn: async (phone) => {
      const { error } = await supabase.rpc('set_payout_phone' as never, {
        p_phone: phone,
      } as never);
      if (error !== null) throw new Error(error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: payoutKeys.all });
    },
  });
}

/**
 * 2547XXXXXXXX back into something a person reads.
 *
 * Stored normalised so it never has to be guessed at; shown the way it would
 * be written on a receipt.
 */
export function formatPayoutPhone(stored: string | null): string {
  if (stored === null || stored === '') return '';
  if (stored.startsWith('254') && stored.length === 12) {
    return `0${stored.slice(3, 6)} ${stored.slice(6, 9)} ${stored.slice(9)}`;
  }
  return stored;
}
