/**
 * Mock implementation of `AuthApi`.
 *
 * Behaves like the real thing in every way that matters for building against
 * it: it is asynchronous, it fails, it rate-limits, it returns generic errors
 * that do not reveal whether an account exists, and it makes you verify an OTP
 * before it hands over a session.
 *
 * Registered accounts live in AsyncStorage so a sign-up survives a reload.
 * Tokens do NOT -- those go to `expo-secure-store` via `tokenStore`, exactly as
 * they will with Supabase.
 */

import { tokenStore } from '@/services/tokenStore';
import { MOCK_ACCOUNTS, MOCK_OTP, type MockAccount } from './seed/index';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AccountStatus,
  ApiError,
  ApiErrorCode,
  Language,
  UserRole,
  VerificationStatus,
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

const REGISTERED_KEY = 'bura.mock.accounts';
const SESSION_KEY = 'bura.mock.session-profile';

/** Simulated round-trip, so loading states are real rather than theoretical. */
const LATENCY_MS = 550;

function delay(ms = LATENCY_MS): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Pending OTP challenges, in memory only -- they die with the process. */
interface Challenge {
  readonly profileId: Uuid;
  readonly sentTo: string;
  readonly purpose: 'SIGN_UP' | 'PASSWORD_RESET';
  attempts: number;
  readonly createdAt: number;
}

const CHALLENGE_TTL_MS = 10 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

/** Failed-login counters, keyed by identifier. Server-side in the real thing. */
interface Throttle {
  count: number;
  lockedUntil: number | null;
}

const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_MS = 60 * 1000;

export class MockAuthApi implements AuthApi {
  private challenges = new Map<string, Challenge>();
  private throttles = new Map<string, Throttle>();
  private accounts: MockAccount[] | null = null;
  private challengeCounter = 0;

  /* ---------------------------------------------------------------- *
   * Account storage
   * ---------------------------------------------------------------- */

  private async loadAccounts(): Promise<MockAccount[]> {
    if (this.accounts !== null) return this.accounts;

    let registered: MockAccount[] = [];
    try {
      const raw = await AsyncStorage.getItem(REGISTERED_KEY);
      if (raw !== null) registered = JSON.parse(raw) as MockAccount[];
    } catch {
      // A corrupt fixture should not brick the app; fall back to the seed.
      registered = [];
    }

    this.accounts = [...MOCK_ACCOUNTS, ...registered];
    return this.accounts;
  }

  private async persistRegistered(account: MockAccount): Promise<void> {
    const existing = this.accounts ?? (await this.loadAccounts());
    existing.push(account);
    this.accounts = existing;

    const seeded = new Set(MOCK_ACCOUNTS.map((a) => a.profile.id));
    const registered = existing.filter((a) => !seeded.has(a.profile.id));
    await AsyncStorage.setItem(REGISTERED_KEY, JSON.stringify(registered));
  }

  private async findByIdentifier(identifier: string): Promise<MockAccount | null> {
    const classified = classifyIdentifier(identifier);
    if (classified === null) return null;

    const accounts = await this.loadAccounts();
    return (
      accounts.find((account) =>
        classified.kind === 'phone'
          ? account.profile.phone === classified.value
          : account.profile.email?.toLowerCase() === classified.value,
      ) ?? null
    );
  }

  /* ---------------------------------------------------------------- *
   * Throttling
   * ---------------------------------------------------------------- */

  private assertNotLocked(key: string): void {
    const throttle = this.throttles.get(key);
    if (throttle?.lockedUntil != null && throttle.lockedUntil > Date.now()) {
      const seconds = Math.ceil((throttle.lockedUntil - Date.now()) / 1000);
      throw new ApiError(ApiErrorCode.TOO_MANY_ATTEMPTS, 'Locked out after repeated failures', {
        retryAfterSeconds: seconds,
      });
    }
  }

  private recordFailure(key: string): void {
    const throttle = this.throttles.get(key) ?? { count: 0, lockedUntil: null };
    throttle.count += 1;
    if (throttle.count >= MAX_LOGIN_ATTEMPTS) {
      throttle.lockedUntil = Date.now() + LOCKOUT_MS;
      throttle.count = 0;
    }
    this.throttles.set(key, throttle);
  }

  private clearFailures(key: string): void {
    this.throttles.delete(key);
  }

  /* ---------------------------------------------------------------- *
   * Session
   * ---------------------------------------------------------------- */

  private async issueSession(profile: Profile): Promise<Session> {
    const session: Session = {
      accessToken: `mock-access-${profile.id}-${Date.now()}`,
      refreshToken: `mock-refresh-${profile.id}`,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      profile,
    };

    await tokenStore.save({
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      expiresAt: session.expiresAt,
    });
    // The profile itself is not sensitive the way a token is, so it can sit in
    // AsyncStorage and give an instant cold start.
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(profile));

    return session;
  }

  /* ---------------------------------------------------------------- *
   * AuthApi
   * ---------------------------------------------------------------- */

  async signUp(request: SignUpRequest): Promise<SignUpResult> {
    await delay();

    const existing = await this.findByIdentifier(request.phone);
    if (existing !== null) {
      // Real systems must not confirm that a number is registered. Here the
      // duplicate has to surface somehow, so it is reported against the field
      // rather than as a bare "account exists".
      throw new ApiError(ApiErrorCode.DUPLICATE, 'Phone already registered', {
        fields: { phone: 'This phone number is already registered. Try logging in.' },
      });
    }

    const accounts = await this.loadAccounts();
    const profileId =
      `00000000-0000-4000-8000-${String(accounts.length + 100).padStart(12, '0')}` as Uuid;
    const now = new Date().toISOString();

    const profile: Profile = {
      id: profileId,
      role: request.role,
      fullName: request.fullName,
      phone: request.phone,
      email: request.email,
      avatarUrl: null,
      accountStatus: AccountStatus.ACTIVE,
      // A new account is unverified: it may browse, but not transact.
      verificationStatus: VerificationStatus.UNVERIFIED,
      phoneVerifiedAt: null,
      emailVerifiedAt: null,
      preferredLanguage: request.preferredLanguage,
      locationId: null,
      locationPath: null,
      averageRating: null,
      completedTransactions: 0,
      createdAt: now,
      updatedAt: now,
    };

    await this.persistRegistered({ profile, password: request.password });

    this.challengeCounter += 1;
    const challengeId = `chal-${this.challengeCounter}-${Date.now()}`;
    this.challenges.set(challengeId, {
      profileId,
      sentTo: request.phone,
      purpose: 'SIGN_UP',
      attempts: 0,
      createdAt: Date.now(),
    });

    return { profileId, otpChallengeId: challengeId, otpSentTo: request.phone };
  }

  async verifyOtp(request: VerifyOtpRequest): Promise<Session> {
    await delay();

    const challenge = this.challenges.get(request.challengeId);
    if (challenge === undefined) {
      throw new ApiError(ApiErrorCode.OTP_EXPIRED, 'Unknown or consumed challenge');
    }
    if (Date.now() - challenge.createdAt > CHALLENGE_TTL_MS) {
      this.challenges.delete(request.challengeId);
      throw new ApiError(ApiErrorCode.OTP_EXPIRED, 'Challenge expired');
    }

    challenge.attempts += 1;
    if (challenge.attempts > MAX_OTP_ATTEMPTS) {
      this.challenges.delete(request.challengeId);
      throw new ApiError(ApiErrorCode.TOO_MANY_ATTEMPTS, 'Too many OTP attempts');
    }

    if (request.code !== MOCK_OTP) {
      throw new ApiError(ApiErrorCode.OTP_INVALID, 'Incorrect code');
    }

    const accounts = await this.loadAccounts();
    const account = accounts.find((a) => a.profile.id === challenge.profileId);
    if (account === undefined) {
      throw new ApiError(ApiErrorCode.NOT_FOUND, 'Account vanished');
    }

    this.challenges.delete(request.challengeId);

    const verified: Profile = {
      ...account.profile,
      phoneVerifiedAt: new Date().toISOString(),
      verificationStatus:
        account.profile.verificationStatus === VerificationStatus.UNVERIFIED
          ? VerificationStatus.PENDING
          : account.profile.verificationStatus,
    };

    const index = accounts.findIndex((a) => a.profile.id === challenge.profileId);
    if (index >= 0) {
      accounts[index] = { ...account, profile: verified };
      this.accounts = accounts;
    }

    return this.issueSession(verified);
  }

  async resendOtp(challengeId: string): Promise<{ readonly otpSentTo: string }> {
    await delay(300);
    const challenge = this.challenges.get(challengeId);
    if (challenge === undefined) {
      throw new ApiError(ApiErrorCode.OTP_EXPIRED, 'Unknown challenge');
    }
    return { otpSentTo: challenge.sentTo };
  }

  async login(request: LoginRequest): Promise<Session> {
    await delay();

    const key = request.identifier.trim().toLowerCase();
    this.assertNotLocked(key);

    const account = await this.findByIdentifier(request.identifier);

    // One generic error for "no such account" and "wrong password" alike, so
    // the response cannot be used to enumerate registered numbers (brief 4).
    if (account === null || account.password !== request.password) {
      this.recordFailure(key);
      throw new ApiError(ApiErrorCode.INVALID_CREDENTIALS, 'Bad identifier or password');
    }

    if (account.profile.accountStatus === AccountStatus.SUSPENDED) {
      throw new ApiError(ApiErrorCode.ACCOUNT_SUSPENDED, 'Account suspended');
    }

    this.clearFailures(key);
    return this.issueSession(account.profile);
  }

  async logout(): Promise<void> {
    await delay(200);
    await tokenStore.clear();
    await AsyncStorage.removeItem(SESSION_KEY);
  }

  async refreshSession(refreshToken: string): Promise<Session> {
    await delay(300);
    const raw = await AsyncStorage.getItem(SESSION_KEY);
    if (raw === null) {
      throw new ApiError(ApiErrorCode.SESSION_EXPIRED, 'No stored profile');
    }
    const profile = JSON.parse(raw) as Profile;
    if (!refreshToken.startsWith('mock-refresh-')) {
      throw new ApiError(ApiErrorCode.SESSION_EXPIRED, 'Malformed refresh token');
    }
    return this.issueSession(profile);
  }

  /**
   * Restore a session on cold start.
   *
   * Returns null rather than throwing when there is nothing stored -- "not
   * logged in" is an ordinary state, not an error.
   */
  async getCurrentSession(): Promise<Session | null> {
    const tokens = await tokenStore.read();
    if (tokens === null) return null;

    const raw = await AsyncStorage.getItem(SESSION_KEY);
    if (raw === null) {
      await tokenStore.clear();
      return null;
    }

    try {
      const profile = JSON.parse(raw) as Profile;
      if (Date.parse(tokens.expiresAt) < Date.now()) {
        return await this.refreshSession(tokens.refreshToken);
      }
      return { ...tokens, profile };
    } catch {
      await tokenStore.clear();
      return null;
    }
  }

  async requestPasswordReset(identifier: string): Promise<void> {
    await delay();
    const account = await this.findByIdentifier(identifier);

    // Always succeeds from the caller's point of view. Reporting "no such
    // account" here would be an enumeration oracle.
    if (account === null) return;

    this.challengeCounter += 1;
    const challengeId = `reset-${this.challengeCounter}`;
    this.challenges.set(challengeId, {
      profileId: account.profile.id,
      sentTo: account.profile.phone,
      purpose: 'PASSWORD_RESET',
      attempts: 0,
      createdAt: Date.now(),
    });
  }

  async confirmPasswordReset(
    challengeId: string,
    code: string,
    newPassword: string,
  ): Promise<void> {
    await delay();
    const challenge = this.challenges.get(challengeId);
    if (challenge === undefined) {
      throw new ApiError(ApiErrorCode.OTP_EXPIRED, 'Unknown challenge');
    }
    if (code !== MOCK_OTP) {
      throw new ApiError(ApiErrorCode.OTP_INVALID, 'Incorrect code');
    }

    const accounts = await this.loadAccounts();
    const index = accounts.findIndex((a) => a.profile.id === challenge.profileId);
    if (index >= 0) {
      const account = accounts[index] as MockAccount;
      accounts[index] = { ...account, password: newPassword };
      this.accounts = accounts;
    }
    this.challenges.delete(challengeId);
  }

  /**
   * Confirm an email address.
   *
   * The mock accepts the fixed OTP and marks the address confirmed, so the
   * screen can be walked through without a mail server. The real adapter
   * verifies a token that only the inbox's owner could have.
   */
  async confirmEmail(email: string, code: string): Promise<Profile> {
    await delay(400);
    if (code !== MOCK_OTP) {
      throw new ApiError(ApiErrorCode.OTP_INVALID, 'That code is not correct');
    }

    const raw = await AsyncStorage.getItem(SESSION_KEY);
    if (raw === null) throw new ApiError(ApiErrorCode.NOT_AUTHENTICATED, 'No session');

    const profile = JSON.parse(raw) as Profile;
    const updated: Profile = {
      ...profile,
      email: email.trim().toLowerCase(),
      emailVerifiedAt: new Date().toISOString(),
    };
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(updated));
    return updated;
  }

  async resendEmailConfirmation(): Promise<void> {
    await delay(300);
  }

  async reauthenticate(password: string): Promise<void> {
    await delay(400);
    const raw = await AsyncStorage.getItem(SESSION_KEY);
    if (raw === null) throw new ApiError(ApiErrorCode.NOT_AUTHENTICATED, 'No session');

    const profile = JSON.parse(raw) as Profile;
    const accounts = await this.loadAccounts();
    const account = accounts.find((a) => a.profile.id === profile.id);

    if (account === undefined || account.password !== password) {
      throw new ApiError(ApiErrorCode.INVALID_CREDENTIALS, 'Re-authentication failed');
    }
  }

  async listDevices(): Promise<readonly AuthDevice[]> {
    await delay(300);
    return [
      {
        id: '00000000-0000-4000-8000-00000000d001' as Uuid,
        label: 'This device',
        platform: 'Android',
        lastSeenAt: new Date().toISOString(),
        isCurrent: true,
      },
    ];
  }

  async revokeDevice(): Promise<void> {
    await delay(300);
  }
}

/** Convenience for the sign-up screen's language default. */
export const DEFAULT_LANGUAGE = Language.EN;
export const DEFAULT_ROLE = UserRole.FARMER;
