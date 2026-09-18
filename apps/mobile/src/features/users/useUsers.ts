/**
 * County accounts, for the administrator.
 *
 * Reads `profiles` directly. Row level security decides what comes back: an
 * administrator sees everyone, and anyone else sees what the profile policies
 * allow — so this hook is safe to call from any screen even though only the
 * admin console uses it today.
 */

import { supabase } from '@/api/supabase/client';
import { activeAdapter } from '@/api/client';
import { ApiAdapterKind } from '@/config/env';
import { USERS as MOCK_USERS } from '@/api/mock/records';
import { useProfile } from '@/stores/session';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserRole, type AccountStatus, type Uuid, type VerificationStatus } from '@bura/core';
import type { RoleCounts } from '@/features/livestock/dashboardStats';

export interface CountyUser {
  readonly id: Uuid;
  readonly name: string;
  readonly role: UserRole;
  readonly phone: string;
  readonly email: string | null;
  readonly ward: string | null;
  readonly status: AccountStatus;
  readonly verification: VerificationStatus;
  readonly joined: string;
}

export const userKeys = {
  all: ['users'] as const,
  county: ['users', 'county'] as const,
};

async function fetchUsers(): Promise<readonly CountyUser[]> {
  if (activeAdapter() === ApiAdapterKind.MOCK) {
    return MOCK_USERS.map((u) => ({
      id: u.id,
      name: u.name,
      role: u.role,
      phone: u.phone,
      email: u.email,
      ward: u.ward,
      status: u.status,
      verification: u.verification,
      joined: u.joined,
    }));
  }

  const { data, error } = await supabase
    .from('profiles')
    .select(
      'id, full_name, role, phone, email, account_status, verification_status, created_at,' +
        ' locations:location_id (name)',
    )
    .order('role');

  if (error !== null) throw new Error(error.message);

  return (data ?? []).map((row) => {
    const typed = row as unknown as {
      id: string;
      full_name: string;
      role: UserRole;
      phone: string;
      email: string | null;
      account_status: AccountStatus;
      verification_status: VerificationStatus;
      created_at: string;
      locations: { name: string } | null;
    };
    return {
      id: typed.id as Uuid,
      name: typed.full_name,
      role: typed.role,
      phone: typed.phone,
      email: typed.email,
      ward: typed.locations?.name ?? null,
      status: typed.account_status,
      verification: typed.verification_status,
      joined: typed.created_at,
    };
  });
}

export function useCountyUsers() {
  const signedIn = useProfile() !== null;

  return useQuery({
    queryKey: userKeys.county,
    queryFn: fetchUsers,
    enabled: signedIn,
    staleTime: 30_000,
  });
}

export function roleCountsOf(users: readonly CountyUser[]): RoleCounts {
  const by = (role: UserRole) => users.filter((u) => u.role === role).length;

  return {
    total: users.length,
    farmers: by(UserRole.FARMER),
    traders: by(UserRole.TRADER),
    vetOfficers: by(UserRole.VET_OFFICER),
    processors: by(UserRole.PROCESSOR),
  };
}

/**
 * Suspend or restore an account.
 *
 * Administration here is deliberately narrow: this is the only write an
 * administrator has. There is no approval gate on sign-in -- a new user reaches
 * their dashboard immediately -- so this is the county's one lever, used after
 * the fact and for a reason.
 *
 * It goes through `set_account_status`, which refuses anyone who is not an
 * administrator and refuses an administrator acting on themselves. The last
 * administrator suspending their own account locks the register and there is
 * no second door.
 */
export function useSetAccountStatus() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { profileId: Uuid; status: AccountStatus; reason: string | null }>({
    mutationFn: async ({ profileId, status, reason }) => {
      const { error } = await supabase.rpc('set_account_status' as never, {
        p_profile_id: profileId,
        p_status: status,
        p_reason: reason,
      } as never);
      if (error !== null) throw new Error(error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: userKeys.all });
    },
  });
}
