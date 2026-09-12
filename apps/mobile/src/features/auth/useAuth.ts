/**
 * Auth mutations.
 *
 * All business logic for signing in and out lives here, not in screens. A
 * screen calls a mutation and renders its state; it never touches the API
 * client or the session store directly.
 */

import { api } from '@/api/client';
import { queryClient } from '@/services/queryClient';
import { useSessionStore } from '@/stores/session';
import { useMutation } from '@tanstack/react-query';
import type {
  LoginRequest,
  Profile,
  Session,
  SignUpRequest,
  SignUpResult,
  VerifyOtpRequest,
} from '@bura/core';

export function useLogin() {
  const signIn = useSessionStore((s) => s.signIn);

  return useMutation<Session, unknown, LoginRequest>({
    mutationFn: (request) => api.auth.login(request),
    onSuccess: (session) => {
      signIn(session.profile);
    },
  });
}

/**
 * Register an account.
 *
 * When the backend confirms the account outright it returns a session, and the
 * user is signed in here — the navigation guard then moves them to their role.
 * When it does not, the caller sends them to the verification screen. Which of
 * the two happens is the backend's decision, not this hook's.
 */
export function useSignUp() {
  const signIn = useSessionStore((s) => s.signIn);

  return useMutation<SignUpResult, unknown, SignUpRequest>({
    mutationFn: (request) => api.auth.signUp(request),
    onSuccess: (result) => {
      if (result.session != null) signIn(result.session.profile);
    },
  });
}

export function useVerifyOtp() {
  const signIn = useSessionStore((s) => s.signIn);

  return useMutation<Session, unknown, VerifyOtpRequest>({
    mutationFn: (request) => api.auth.verifyOtp(request),
    onSuccess: (session) => {
      signIn(session.profile);
    },
  });
}

export function useResendOtp() {
  return useMutation({
    mutationFn: (challengeId: string) => api.auth.resendOtp(challengeId),
  });
}

/**
 * Verify the emailed code and set a new password.
 *
 * Deliberately does not sign the user in afterwards. Making them log in with
 * the password they just chose confirms it is the one they meant, and means a
 * reset code alone never produces a usable session.
 */
/**
 * Confirm an email address with the code sent to it.
 *
 * Updates the session profile on success, so the prompt asking the user to
 * confirm disappears the moment they have.
 */
export function useConfirmEmail() {
  const updateProfile = useSessionStore((s) => s.updateProfile);

  return useMutation<Profile, unknown, { email: string; code: string }>({
    mutationFn: ({ email, code }) => api.auth.confirmEmail(email, code),
    onSuccess: (profile) => {
      updateProfile(profile);
    },
  });
}

export function useResendEmailConfirmation() {
  return useMutation({
    mutationFn: (email: string) => api.auth.resendEmailConfirmation(email),
  });
}

export function useConfirmPasswordReset() {
  return useMutation<
    void,
    unknown,
    { challengeId: string; code: string; newPassword: string }
  >({
    mutationFn: ({ challengeId, code, newPassword }) =>
      api.auth.confirmPasswordReset(challengeId, code, newPassword),
  });
}

export function useRequestPasswordReset() {
  return useMutation({
    mutationFn: (identifier: string) => api.auth.requestPasswordReset(identifier),
  });
}

export function useLogout() {
  const signOut = useSessionStore((s) => s.signOut);

  return useMutation({
    mutationFn: () => api.auth.logout(),
    // Sign out locally even if the network call fails. Leaving a user stuck in
    // a session they asked to end would be worse than a stale server session.
    onSettled: () => {
      signOut();
      // Drop every cached query: the next user of this device must not see the
      // previous user's herd.
      queryClient.clear();
    },
  });
}
