/**
 * `AuthApi` implemented against Supabase Auth.
 *
 * Screens are unchanged from the mock: they depend on the interface, not on
 * this. What differs is where the guarantees come from -- rate limiting,
 * password hashing and session issuance are now Supabase's, and role is read
 * from `profiles` under RLS rather than from a fixture.
 *
 * Errors are translated into the shared `ApiError` vocabulary here, so no
 * screen ever sees a Supabase error shape.
 */

import { supabase } from './client';
import {
  ApiError,
  ApiErrorCode,
  classifyIdentifier,
  type AuthApi,
  type AuthDevice,
  type LoginRequest,
  type Profile,
  type Session,
  type SignUpRequest,
  type SignUpResult,
  type Uuid,
  type VerifyOtpRequest,
} from '@bura/core';
import type { AuthError, Session as SbSession } from '@supabase/supabase-js';

/**
 * Map a Supabase auth failure onto our vocabulary.
 *
 * Deliberately collapses "no such account" and "wrong password" into one
 * INVALID_CREDENTIALS: distinguishing them would let this endpoint be used to
 * discover which phone numbers are registered.
 */
function translate(error: AuthError): ApiError {
  const message = error.message.toLowerCase();

  if (error.status === 429 || message.includes('rate limit')) {
    return new ApiError(ApiErrorCode.RATE_LIMITED, error.message, { retryAfterSeconds: 60 });
  }
  if (message.includes('invalid login') || message.includes('invalid credentials')) {
    return new ApiError(ApiErrorCode.INVALID_CREDENTIALS, error.message);
  }
  if (message.includes('already registered') || message.includes('already exists')) {
    return new ApiError(ApiErrorCode.DUPLICATE, error.message, {
      fields: { phone: 'This phone number is already registered. Try logging in.' },
    });
  }
  if (message.includes('token has expired') || message.includes('expired')) {
    return new ApiError(ApiErrorCode.OTP_EXPIRED, error.message);
  }
  if (message.includes('invalid token') || message.includes('otp')) {
    return new ApiError(ApiErrorCode.OTP_INVALID, error.message);
  }
  if (message.includes('password') && message.includes('weak')) {
    return new ApiError(ApiErrorCode.WEAK_PASSWORD, error.message);
  }
  if (error.status === 401 || error.status === 403) {
    return new ApiError(ApiErrorCode.FORBIDDEN, error.message);
  }
  if (error.status !== undefined && error.status >= 500) {
    return new ApiError(ApiErrorCode.SERVER_ERROR, error.message, { retryable: true });
  }
  return new ApiError(ApiErrorCode.SERVER_ERROR, error.message, { cause: error });
}

/** Row shape returned by the profile query below. */
interface ProfileRow {
  id: string;
  role: Profile['role'];
  full_name: string;
  phone: string;
  email: string | null;
  avatar_url: string | null;
  account_status: Profile['accountStatus'];
  verification_status: Profile['verificationStatus'];
  phone_verified_at: string | null;
  email_verified_at: string | null;
  preferred_language: Profile['preferredLanguage'];
  location_id: string | null;
  average_rating: number | null;
  completed_transactions: number;
  created_at: string;
  updated_at: string;
}

export class SupabaseAuthApi implements AuthApi {
  /**
   * Load the caller's profile and resolve their ward.
   *
   * The profile is the authority on role. Nothing downstream reads a role from
   * a token claim, because a token claim is set at issue time and would go
   * stale the moment an administrator changed it.
   */
  private async loadProfile(userId: string): Promise<Profile> {
    const { data, error } = await supabase
      .from('profiles')
      .select(
        'id, role, full_name, phone, email, avatar_url, account_status, verification_status,' +
          ' phone_verified_at, email_verified_at, preferred_language, location_id,' +
          ' average_rating, completed_transactions, created_at, updated_at',
      )
      .eq('id', userId)
      .single<ProfileRow>();

    if (error !== null || data === null) {
      throw new ApiError(
        ApiErrorCode.NOT_FOUND,
        error?.message ?? 'Profile not found for authenticated user',
      );
    }

    if (data.account_status === 'SUSPENDED') {
      throw new ApiError(ApiErrorCode.ACCOUNT_SUSPENDED, 'Account suspended');
    }

    let locationPath: Profile['locationPath'] = null;
    if (data.location_id !== null) {
      const { data: path } = await supabase
        .rpc('location_path', { target: data.location_id })
        .maybeSingle<{
          county: string | null;
          sub_county: string | null;
          ward: string | null;
          village: string | null;
        }>();

      if (path) {
        locationPath = {
          county: path.county ?? '',
          subCounty: path.sub_county,
          ward: path.ward,
          village: path.village,
        };
      }
    }

    return {
      id: data.id as Uuid,
      role: data.role,
      fullName: data.full_name,
      phone: data.phone,
      email: data.email,
      avatarUrl: data.avatar_url,
      accountStatus: data.account_status,
      verificationStatus: data.verification_status,
      phoneVerifiedAt: data.phone_verified_at,
      emailVerifiedAt: data.email_verified_at,
      preferredLanguage: data.preferred_language,
      locationId: (data.location_id as Uuid | null) ?? null,
      locationPath,
      averageRating: data.average_rating,
      completedTransactions: data.completed_transactions,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  private async toSession(sb: SbSession): Promise<Session> {
    return {
      accessToken: sb.access_token,
      refreshToken: sb.refresh_token,
      expiresAt: new Date((sb.expires_at ?? 0) * 1000).toISOString(),
      profile: await this.loadProfile(sb.user.id),
    };
  }

  async signUp(request: SignUpRequest): Promise<SignUpResult> {
    const { data, error } = await supabase.auth.signUp({
      phone: request.phone,
      password: request.password,
      options: {
        // The database trigger reads this once, validates it, and never trusts
        // a client-supplied role again. ADMIN here is refused outright.
        data: {
          role: request.role,
          full_name: request.fullName,
          phone: request.phone,
          preferred_language: request.preferredLanguage,
        },
      },
    });

    if (error !== null) throw translate(error);
    if (data.user === null) {
      throw new ApiError(ApiErrorCode.SERVER_ERROR, 'Sign-up returned no user');
    }

    /*
     * Attach the email address, if one was given.
     *
     * `signUp` takes a phone OR an email as the identifier, not both, so the
     * address the form collects has nowhere to go in that call. Left there, it
     * is collected, shown back to the user, and silently discarded — and
     * password reset, which is by email, could never work for anyone who
     * registered through the app.
     *
     * Done after the account exists, using the session it just issued, so the
     * user is only ever setting an address on their own account.
     */
    if (request.email != null && request.email !== '' && data.session !== null) {
      await this.attachEmail(request.email, data.user.id);
    }

    return {
      profileId: data.user.id as Uuid,
      // Supabase tracks the OTP against the phone number itself, so the
      // challenge id is the number the code was sent to.
      otpChallengeId: request.phone,
      otpSentTo: request.phone,
      // Present when the project confirms phone sign-ups outright, which is
      // what it must do while no SMS provider exists to deliver a code.
      session: data.session === null ? null : await this.toSession(data.session),
    };
  }

  /**
   * Record an email address against a freshly created account.
   *
   * Two stores are involved. `profiles.email` is what the app displays, and is
   * written here. `auth.users.email` is what password reset looks an account up
   * by, and is NOT written here: `updateUser` parks a new address in
   * `new_email` until the owner confirms it from their inbox, which is the
   * correct behaviour — an unconfirmed address is a claim, not a fact.
   *
   * The consequence is worth being precise about: until the user confirms,
   * password reset will not find them. Reset silently reports success for
   * unknown addresses, by design, so this failure is invisible from the
   * outside. Confirming turns it on.
   *
   * A failure here is not fatal. The account is already created and usable.
   */
  private async attachEmail(email: string, userId: string): Promise<void> {
    const address = email.trim().toLowerCase();

    // Sends the confirmation to the address given; applies on confirmation.
    await supabase.auth.updateUser({ email: address }).catch(() => undefined);

    await supabase.from('profiles').update({ email: address }).eq('id', userId);
  }

  async verifyOtp(request: VerifyOtpRequest): Promise<Session> {
    const { data, error } = await supabase.auth.verifyOtp({
      phone: request.challengeId,
      token: request.code,
      type: 'sms',
    });

    if (error !== null) throw translate(error);
    if (data.session === null) {
      throw new ApiError(ApiErrorCode.OTP_INVALID, 'Verification returned no session');
    }
    return this.toSession(data.session);
  }

  async resendOtp(challengeId: string): Promise<{ readonly otpSentTo: string }> {
    const { error } = await supabase.auth.resend({ type: 'sms', phone: challengeId });
    if (error !== null) throw translate(error);
    return { otpSentTo: challengeId };
  }

  async login(request: LoginRequest): Promise<Session> {
    const classified = classifyIdentifier(request.identifier);
    if (classified === null) {
      // Same generic error as a wrong password: a distinct "that is not a
      // valid number" would still confirm nothing, but keeping one shape here
      // keeps the screen simple.
      throw new ApiError(ApiErrorCode.INVALID_CREDENTIALS, 'Unrecognised identifier');
    }

    const credentials =
      classified.kind === 'phone'
        ? { phone: classified.value, password: request.password }
        : { email: classified.value, password: request.password };

    const { data, error } = await supabase.auth.signInWithPassword(credentials);
    if (error !== null) throw translate(error);
    if (data.session === null) {
      throw new ApiError(ApiErrorCode.INVALID_CREDENTIALS, 'Login returned no session');
    }
    return this.toSession(data.session);
  }

  async logout(): Promise<void> {
    const { error } = await supabase.auth.signOut();
    // A failed sign-out still clears local state; leaving someone stuck in a
    // session they asked to end is worse than a stale server session.
    if (error !== null && error.status !== 401 && error.status !== 403) {
      throw translate(error);
    }
  }

  async refreshSession(refreshToken: string): Promise<Session> {
    const { data, error } = await supabase.auth.refreshSession({ refresh_token: refreshToken });
    if (error !== null) throw new ApiError(ApiErrorCode.SESSION_EXPIRED, error.message);
    if (data.session === null) {
      throw new ApiError(ApiErrorCode.SESSION_EXPIRED, 'Refresh returned no session');
    }
    return this.toSession(data.session);
  }

  /**
   * Restore a session on cold start.
   *
   * Returns null rather than throwing when there is nothing stored: signed out
   * is an ordinary state, not an error.
   */
  async getCurrentSession(): Promise<Session | null> {
    const { data, error } = await supabase.auth.getSession();
    if (error !== null || data.session === null) return null;

    try {
      return await this.toSession(data.session);
    } catch (cause) {
      // A suspended account, or a profile that no longer resolves. Clear the
      // local session so the app lands on the login screen rather than looping.
      await supabase.auth.signOut().catch(() => undefined);
      if (ApiError.hasCode(cause, ApiErrorCode.ACCOUNT_SUSPENDED)) throw cause;
      return null;
    }
  }

  /**
   * Send a reset code to an email address.
   *
   * Email only. A reset code has to reach the person, and SMS costs money per
   * message where email does not — so the recovery channel is the one that
   * works without a per-message budget.
   *
   * Always resolves successfully, even for an address with no account.
   * Reporting "no such account" here would turn this screen into an oracle for
   * discovering who is registered.
   */
  async requestPasswordReset(identifier: string): Promise<void> {
    const classified = classifyIdentifier(identifier);
    if (classified === null || classified.kind !== 'email') return;

    await supabase.auth.resetPasswordForEmail(classified.value);
  }

  /**
   * Verify the emailed code and set the new password.
   *
   * `challengeId` is the email address the code was sent to. Verifying a
   * recovery code issues a short-lived session, which is what authorises the
   * password change that follows — so the two steps cannot be separated, and a
   * code alone is never enough to take over an account.
   */
  async confirmPasswordReset(
    challengeId: string,
    code: string,
    newPassword: string,
  ): Promise<void> {
    const { error: verifyError } = await supabase.auth.verifyOtp({
      email: challengeId,
      token: code,
      type: 'recovery',
    });
    if (verifyError !== null) throw translate(verifyError);

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error !== null) throw translate(error);

    // The recovery session is not the session the user should carry onward:
    // they must log in with the password they just chose, which also proves it
    // is the one they intended.
    await supabase.auth.signOut().catch(() => undefined);
  }

  /**
   * Confirm an email address with the code sent to it.
   *
   * Verifying an `email_change` token is what promotes the address from
   * `new_email` to `email`, and `auth.users.email` is what password reset looks
   * an account up by — so this call is the difference between a user being able
   * to reset their password and not.
   */
  async confirmEmail(email: string, code: string): Promise<Profile> {
    const address = email.trim().toLowerCase();

    const { data, error } = await supabase.auth.verifyOtp({
      email: address,
      token: code,
      type: 'email_change',
    });
    if (error !== null) throw translate(error);

    const userId = data.user?.id;
    if (userId === undefined) {
      throw new ApiError(ApiErrorCode.OTP_INVALID, 'Confirmation returned no user');
    }

    // Mirror it onto the profile, which is what the app reads. The trigger
    // copies the address at insert time only, and there was none back then.
    await supabase
      .from('profiles')
      .update({ email: address, email_verified_at: new Date().toISOString() })
      .eq('id', userId);

    return this.loadProfile(userId);
  }

  /**
   * Send the confirmation code again.
   *
   * Re-issuing the change is what triggers a fresh email; `resend` covers
   * sign-up confirmations rather than an address added later.
   */
  async resendEmailConfirmation(email: string): Promise<void> {
    const { error } = await supabase.auth.updateUser({ email: email.trim().toLowerCase() });
    if (error !== null) throw translate(error);
  }

  /** Re-authentication before a sensitive change, e.g. a payout number. */
  async reauthenticate(password: string): Promise<void> {
    const { data } = await supabase.auth.getUser();
    const phone = data.user?.phone;
    const email = data.user?.email;

    if (phone === undefined && email === undefined) {
      throw new ApiError(ApiErrorCode.NOT_AUTHENTICATED, 'No active session');
    }

    const { error } = await supabase.auth.signInWithPassword(
      phone !== undefined && phone !== ''
        ? { phone: phone.startsWith('+') ? phone : `+${phone}`, password }
        : { email: email as string, password },
    );
    if (error !== null) throw new ApiError(ApiErrorCode.INVALID_CREDENTIALS, error.message);
  }

  /**
   * Device management is phase 2 proper: it needs a `user_devices` table
   * recording each push token and last-seen time. Supabase exposes no
   * per-device session list, so there is nothing honest to return yet.
   */
  async listDevices(): Promise<readonly AuthDevice[]> {
    const { data } = await supabase.auth.getSession();
    if (data.session === null) return [];

    return [
      {
        id: data.session.user.id as Uuid,
        label: 'This device',
        platform: 'Mobile',
        lastSeenAt: new Date().toISOString(),
        isCurrent: true,
      },
    ];
  }

  async revokeDevice(): Promise<void> {
    throw new ApiError(
      ApiErrorCode.SERVER_ERROR,
      'Device revocation requires the user_devices table, which lands with push notifications',
    );
  }
}
