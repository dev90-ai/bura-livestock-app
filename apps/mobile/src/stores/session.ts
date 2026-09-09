/**
 * Session state.
 *
 * Zustand holds local session/UI state; React Query owns server state. The two
 * do not overlap -- anything fetched from the API belongs in a query, and only
 * "who is signed in on this device" lives here.
 *
 * The access token is deliberately NOT stored in this object. It lives in
 * `expo-secure-store` behind `src/services/tokenStore`, because Zustand state
 * is plain in-memory JavaScript and, in a persisted store, would end up in
 * AsyncStorage in clear text (brief 4).
 *
 * PHASE 1: `signInAs` is a scaffold used to exercise the navigation shell
 * before the auth module exists. Phase 2 replaces it with the real flow, and
 * the setter is removed.
 */

import { UserRole, type Profile } from '@bura/core';
import { create } from 'zustand';

export type SessionStatus =
  /** Reading persisted credentials; the splash screen stays up. */
  | 'hydrating'
  | 'signedOut'
  /** Credentials valid but the phone number is not yet confirmed. */
  | 'pendingVerification'
  | 'signedIn';

interface SessionState {
  status: SessionStatus;
  profile: Profile | null;

  /** Set once the app has finished reading persisted credentials. */
  setHydrated: (profile: Profile | null) => void;
  setProfile: (profile: Profile) => void;
  signOut: () => void;

  /** @deprecated Phase 1 scaffold. Removed when real auth lands in phase 2. */
  signInAs: (role: Exclude<UserRole, 'ADMIN'>) => void;
}

export const useSessionStore = create<SessionState>((set) => ({
  status: 'hydrating',
  profile: null,

  setHydrated: (profile) =>
    set({ profile, status: profile === null ? 'signedOut' : 'signedIn' }),

  setProfile: (profile) => set({ profile, status: 'signedIn' }),

  signOut: () => set({ profile: null, status: 'signedOut' }),

  signInAs: (role) => set({ profile: makeScaffoldProfile(role), status: 'signedIn' }),
}));

/** Selectors, so components subscribe to one field rather than the whole store. */
export const useSessionStatus = () => useSessionStore((s) => s.status);
export const useProfile = () => useSessionStore((s) => s.profile);
export const useRole = () => useSessionStore((s) => s.profile?.role ?? null);

/**
 * A believable profile for shell development.
 *
 * Confined to this file so that deleting the scaffold in phase 2 is a single
 * clean removal rather than a hunt for fixtures scattered through screens.
 */
function makeScaffoldProfile(role: Exclude<UserRole, 'ADMIN'>): Profile {
  const now = new Date().toISOString();
  return {
    id: '00000000-0000-4000-8000-000000000001' as Profile['id'],
    role,
    adminScope: null,
    fullName: role === UserRole.FARMER ? 'Halima Abdi' : 'Kipande Traders Ltd',
    phone: '+254712345678',
    email: null,
    avatarUrl: null,
    accountStatus: 'ACTIVE',
    verificationStatus: 'VERIFIED',
    phoneVerifiedAt: now,
    emailVerifiedAt: null,
    preferredLanguage: 'en',
    locationId: null,
    locationPath: {
      county: 'Tana River',
      subCounty: 'Galole',
      ward: 'Bura',
      village: null,
    },
    averageRating: 4.6,
    completedTransactions: 12,
    createdAt: now,
    updatedAt: now,
  };
}
