/**
 * Seeded demo accounts.
 *
 * These exist so the app is walkable before Supabase lands, and so a
 * demonstration has believable data rather than "Test User 1".
 *
 * SECURITY NOTE: passwords are stored in plain text here because this file is a
 * fixture, not a credential store. The Supabase adapter never sees a password
 * at all -- Auth handles hashing server-side. Nothing in this file survives
 * phase 17.
 */

import {
  AccountStatus,
  AdminScope,
  BusinessType,
  Language,
  UserRole,
  VerificationStatus,
  type BusinessProfile,
  type FarmerProfile,
  type Profile,
  type Uuid,
} from '@bura/core';

export interface MockAccount {
  readonly profile: Profile;
  readonly password: string;
  readonly farmer?: FarmerProfile;
  readonly business?: BusinessProfile;
}

const NOW = '2026-09-09T06:00:00.000Z';

function uuid(n: number): Uuid {
  return `00000000-0000-4000-8000-${String(n).padStart(12, '0')}` as Uuid;
}

function baseProfile(
  n: number,
  overrides: Partial<Profile> & Pick<Profile, 'role' | 'fullName' | 'phone'>,
): Profile {
  return {
    id: uuid(n),
    adminScope: null,
    email: null,
    avatarUrl: null,
    accountStatus: AccountStatus.ACTIVE,
    verificationStatus: VerificationStatus.VERIFIED,
    phoneVerifiedAt: NOW,
    emailVerifiedAt: null,
    preferredLanguage: Language.EN,
    locationId: null,
    locationPath: {
      county: 'Tana River',
      subCounty: 'Galole',
      ward: 'Bura',
      village: null,
    },
    averageRating: null,
    completedTransactions: 0,
    createdAt: '2026-03-14T09:20:00.000Z',
    updatedAt: NOW,
    ...overrides,
  };
}

/**
 * The demo roster.
 *
 * Deliberately includes an unverified buyer and a pending-OTP farmer, so the
 * blocked paths -- offer ceilings, verification gates -- can be demonstrated
 * rather than only described.
 */
export const MOCK_ACCOUNTS: readonly MockAccount[] = [
  {
    password: 'Farmer123',
    profile: baseProfile(1, {
      role: UserRole.FARMER,
      fullName: 'Halima Abdi',
      phone: '+254712345678',
      averageRating: 4.7,
      completedTransactions: 14,
    }),
    farmer: {
      profileId: uuid(1),
      nationalId: '23456789',
      homestead: {
        latitude: -1.1013,
        longitude: 39.9542,
        accuracyMeters: 12,
        capturedAt: '2026-03-14T09:22:00.000Z',
      },
      primarySpeciesId: null,
      declaredHerdSize: 46,
      createdAt: '2026-03-14T09:22:00.000Z',
      updatedAt: NOW,
    },
  },
  {
    password: 'Farmer123',
    profile: baseProfile(2, {
      role: UserRole.FARMER,
      fullName: 'Yusuf Komora',
      phone: '+254723456789',
      preferredLanguage: Language.SW,
      averageRating: 4.2,
      completedTransactions: 6,
      locationPath: {
        county: 'Tana River',
        subCounty: 'Galole',
        ward: 'Chewani',
        village: null,
      },
    }),
    farmer: {
      profileId: uuid(2),
      nationalId: '31245678',
      homestead: null,
      primarySpeciesId: null,
      declaredHerdSize: 120,
      createdAt: '2026-04-02T11:05:00.000Z',
      updatedAt: NOW,
    },
  },
  {
    password: 'Trader123',
    profile: baseProfile(3, {
      role: UserRole.BUYER,
      fullName: 'Amina Salim',
      phone: '+254734567890',
      email: 'amina@kipandetraders.co.ke',
      emailVerifiedAt: NOW,
      averageRating: 4.8,
      completedTransactions: 37,
      locationPath: {
        county: 'Tana River',
        subCounty: 'Hola',
        ward: 'Hola',
        village: null,
      },
    }),
    business: {
      profileId: uuid(3),
      businessName: 'Kipande Traders Ltd',
      licenceNumber: 'TRC/LVS/2024/0198',
      kraPin: 'A012345678Z',
      businessType: BusinessType.ABATTOIR,
      locationId: null,
      facilityAddress: 'Hola Town, opposite the livestock market',
      unverifiedOfferCeiling: null,
      createdAt: '2026-02-19T08:00:00.000Z',
      updatedAt: NOW,
    },
  },
  {
    password: 'Trader123',
    profile: baseProfile(4, {
      role: UserRole.BUYER,
      fullName: 'Peter Mwangi',
      phone: '+254745678901',
      email: 'peter@savannahmeats.co.ke',
      emailVerifiedAt: null,
      // Unverified on purpose: this account demonstrates the offer ceiling and
      // the "browse but do not transact" gate.
      verificationStatus: VerificationStatus.PENDING,
      completedTransactions: 0,
      locationPath: {
        county: 'Tana River',
        subCounty: 'Hola',
        ward: 'Hola',
        village: null,
      },
    }),
    business: {
      profileId: uuid(4),
      businessName: 'Savannah Meats',
      licenceNumber: 'TRC/LVS/2026/0451',
      kraPin: 'A987654321B',
      businessType: BusinessType.BUTCHERY,
      locationId: null,
      facilityAddress: 'Hola Town',
      unverifiedOfferCeiling: 50_000,
      createdAt: '2026-08-28T14:30:00.000Z',
      updatedAt: NOW,
    },
  },
  {
    password: 'Admin123',
    profile: baseProfile(5, {
      role: UserRole.ADMIN,
      adminScope: AdminScope.COUNTY_ADMIN,
      fullName: 'Grace Wanjiku',
      phone: '+254756789012',
      email: 'g.wanjiku@tanariver.go.ke',
      emailVerifiedAt: NOW,
      locationPath: {
        county: 'Tana River',
        subCounty: null,
        ward: null,
        village: null,
      },
    }),
  },
  {
    password: 'Vet12345',
    profile: baseProfile(6, {
      role: UserRole.ADMIN,
      // A veterinary officer is an administrator with a restricted permission
      // set, never a fourth account type (brief 3.3). They verify health, issue
      // permits and raise outbreak alerts, but cannot manage users or settings.
      adminScope: AdminScope.VET_OFFICER,
      fullName: 'Dr Omar Hassan',
      phone: '+254767890123',
      email: 'o.hassan@tanariver.go.ke',
      emailVerifiedAt: NOW,
      locationPath: {
        county: 'Tana River',
        subCounty: 'Galole',
        ward: null,
        village: null,
      },
    }),
  },
];

/** Shown on the login screen so the demo accounts are discoverable. */
export interface DemoCredential {
  readonly label: string;
  readonly subtitle: string;
  readonly phone: string;
  readonly password: string;
  readonly role: UserRole;
  readonly verified: boolean;
}

const ADMIN_SCOPE_LABEL: Readonly<Record<AdminScope, string>> = {
  SUPER_ADMIN: 'System administrator',
  COUNTY_ADMIN: 'County administrator',
  VET_OFFICER: 'Veterinary officer',
};

function describe(account: MockAccount): string {
  if (account.profile.adminScope !== null) {
    return ADMIN_SCOPE_LABEL[account.profile.adminScope];
  }
  if (account.business !== undefined) return account.business.businessName;
  return `${account.farmer?.declaredHerdSize ?? 0} animals · ${account.profile.locationPath?.ward ?? ''} ward`;
}

export const DEMO_CREDENTIALS: readonly DemoCredential[] = MOCK_ACCOUNTS.map((account) => ({
  label: account.profile.fullName,
  subtitle: describe(account),
  phone: account.profile.phone,
  password: account.password,
  role: account.profile.role,
  verified: account.profile.verificationStatus === VerificationStatus.VERIFIED,
}));

/**
 * The OTP the mock always accepts.
 *
 * Fixed rather than random so a demonstration never stalls waiting for an SMS
 * that is not coming.
 */
export const MOCK_OTP = '123456';
