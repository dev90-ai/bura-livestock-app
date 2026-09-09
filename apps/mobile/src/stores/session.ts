/**
 * Session state.
 *
 * Zustand holds local session state; React Query owns server state. Tokens are
 * NOT here -- they live in `expo-secure-store` behind `tokenStore`, because a
 * Zustand store is plain in-memory JavaScript and, once persisted, would put
 * credentials in AsyncStorage in clear text (brief 4).
 *
 * Navigation reacts to `status`. The guard in `app/_layout.tsx` watches it, so
 * signing in or out moves the user without any screen calling `router.replace`.
 */

import { UserRole, type Profile } from '@bura/core';
import { create } from 'zustand';

export type SessionStatus =
  /** Reading persisted credentials; the splash screen stays up. */
  | 'hydrating'
  | 'signedOut'
  /** Credentials accepted but the phone number is not yet confirmed. */
  | 'pendingVerification'
  | 'signedIn';

interface SessionState {
  status: SessionStatus;
  profile: Profile | null;

  /** Called once the cold-start session read finishes. */
  setHydrated: (profile: Profile | null) => void;
  /** Called on successful login or OTP verification. */
  signIn: (profile: Profile) => void;
  /** Patch the profile in place, e.g. after completing a profile step. */
  updateProfile: (patch: Partial<Profile>) => void;
  signOut: () => void;
}

export const useSessionStore = create<SessionState>((set) => ({
  status: 'hydrating',
  profile: null,

  setHydrated: (profile) =>
    set({ profile, status: profile === null ? 'signedOut' : 'signedIn' }),

  signIn: (profile) => set({ profile, status: 'signedIn' }),

  updateProfile: (patch) =>
    set((state) =>
      state.profile === null ? state : { profile: { ...state.profile, ...patch } },
    ),

  signOut: () => set({ profile: null, status: 'signedOut' }),
}));

/* Selectors, so a component subscribes to one field rather than the store. */
export const useSessionStatus = () => useSessionStore((s) => s.status);
export const useProfile = () => useSessionStore((s) => s.profile);
export const useRole = () => useSessionStore((s) => s.profile?.role ?? null);

/**
 * The route group a signed-in role belongs in.
 *
 * Written as literals rather than derived from `ROLE_SPECS` so expo-router's
 * generated route types can check them: a typo becomes a build error instead of
 * a blank screen.
 */
export function homeRouteForRole(
  role: UserRole | null,
): '/(farmer)' | '/(trader)' | '/(vet)' | '/(processor)' | '/(admin)' {
  switch (role) {
    case UserRole.FARMER:
      return '/(farmer)';
    case UserRole.TRADER:
      return '/(trader)';
    case UserRole.VET_OFFICER:
      return '/(vet)';
    case UserRole.PROCESSOR:
      return '/(processor)';
    case UserRole.ADMIN:
      return '/(admin)';
    default:
      return '/(farmer)';
  }
}

/** Every authenticated route group, for the navigation guard. */
export const APP_GROUPS = [
  '(farmer)',
  '(trader)',
  '(vet)',
  '(processor)',
  '(admin)',
] as const;
