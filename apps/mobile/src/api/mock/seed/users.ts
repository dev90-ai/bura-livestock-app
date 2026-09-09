/**
 * Demo accounts, one or more per role.
 *
 * SECURITY NOTE: passwords sit in plain text because this is a fixture, not a
 * credential store. The Supabase adapter never sees a password at all -- Auth
 * hashes server-side. Nothing here survives phase 17.
 */

import { locationPathFor } from './reference';
import {
  AccountStatus,
  BusinessType,
  Language,
  UserRole,
  VerificationStatus,
  type BusinessProfile,
  type FarmerProfile,
  type Profile,
  type Uuid,
  type VetProfile,
} from '@bura/core';

export interface MockAccount {
  readonly profile: Profile;
  readonly password: string;
  readonly farmer?: FarmerProfile;
  readonly business?: BusinessProfile;
  readonly vet?: VetProfile;
  /** How many animals to generate for this owner. */
  readonly herdSize?: number;
}

const NOW = '2026-09-09T06:00:00.000Z';

export function uid(n: number): Uuid {
  return `u5e70000-0000-4000-8000-${String(n).padStart(12, '0')}` as Uuid;
}

/** Chewele, in Bura sub-county — where most of the demo activity happens. */
const BURA_WARD = '10c00000-0000-4000-8000-000000000031' as Uuid;
const KINAKOMBA_WARD = '10c00000-0000-4000-8000-000000000011' as Uuid;
/** Hirimani, also in Bura — the trading and processing side. */
const HIRIMANI_WARD = '10c00000-0000-4000-8000-000000000032' as Uuid;
/** Bangale — the second trader's base. */
const BANGALE_WARD = '10c00000-0000-4000-8000-000000000033' as Uuid;

function profile(
  n: number,
  o: Partial<Profile> & Pick<Profile, 'role' | 'fullName' | 'phone'>,
): Profile {
  return {
    id: uid(n),
    email: null,
    avatarUrl: null,
    accountStatus: AccountStatus.ACTIVE,
    verificationStatus: VerificationStatus.VERIFIED,
    phoneVerifiedAt: NOW,
    emailVerifiedAt: null,
    preferredLanguage: Language.EN,
    locationId: BURA_WARD,
    locationPath: locationPathFor(BURA_WARD),
    averageRating: null,
    completedTransactions: 0,
    createdAt: '2026-03-14T09:20:00.000Z',
    updatedAt: NOW,
    ...o,
  };
}

export const MOCK_ACCOUNTS: readonly MockAccount[] = [
  /* ---------------- Farmers ---------------- */
  {
    password: 'Farmer123',
    herdSize: 34,
    profile: profile(1, {
      role: UserRole.FARMER,
      fullName: 'Ahmed Hassan',
      phone: '+254712345678',
      averageRating: 4.7,
      completedTransactions: 14,
    }),
    farmer: {
      profileId: uid(1),
      nationalId: '23456789',
      homestead: {
        latitude: -1.1247,
        longitude: 39.8503,
        accuracyMeters: 12,
        capturedAt: '2026-03-14T09:22:00.000Z',
      },
      primarySpeciesId: null,
      declaredHerdSize: 34,
      createdAt: '2026-03-14T09:22:00.000Z',
      updatedAt: NOW,
    },
  },
  {
    password: 'Farmer123',
    herdSize: 21,
    profile: profile(2, {
      role: UserRole.FARMER,
      fullName: 'Halima Abdi',
      phone: '+254723456789',
      preferredLanguage: Language.SW,
      averageRating: 4.4,
      completedTransactions: 6,
      locationId: KINAKOMBA_WARD,
      locationPath: locationPathFor(KINAKOMBA_WARD),
    }),
    farmer: {
      profileId: uid(2),
      nationalId: '31245678',
      homestead: null,
      primarySpeciesId: null,
      declaredHerdSize: 21,
      createdAt: '2026-04-02T11:05:00.000Z',
      updatedAt: NOW,
    },
  },

  /* ---------------- Trader ---------------- */
  {
    password: 'Trader123',
    profile: profile(3, {
      role: UserRole.TRADER,
      fullName: 'Amina Salim',
      phone: '+254734567890',
      email: 'amina@kipandetraders.co.ke',
      emailVerifiedAt: NOW,
      averageRating: 4.8,
      completedTransactions: 37,
      locationId: HIRIMANI_WARD,
      locationPath: locationPathFor(HIRIMANI_WARD),
    }),
    business: {
      profileId: uid(3),
      businessName: 'Kipande Traders Ltd',
      licenceNumber: 'TRC/LVS/2024/0198',
      kraPin: 'A012345678Z',
      businessType: BusinessType.TRADER,
      locationId: null,
      facilityAddress: 'Hola Town, opposite the livestock market',
      unverifiedOfferCeiling: null,
      createdAt: '2026-02-19T08:00:00.000Z',
      updatedAt: NOW,
    },
  },
  {
    password: 'Trader123',
    profile: profile(4, {
      role: UserRole.TRADER,
      fullName: 'Peter Mwangi',
      phone: '+254745678901',
      email: 'peter@savannahlivestock.co.ke',
      // Unverified on purpose: demonstrates the offer ceiling and the
      // browse-but-do-not-transact gate.
      verificationStatus: VerificationStatus.PENDING,
      completedTransactions: 0,
      locationId: BANGALE_WARD,
      locationPath: locationPathFor(BANGALE_WARD),
    }),
    business: {
      profileId: uid(4),
      businessName: 'Savannah Livestock',
      licenceNumber: 'TRC/LVS/2026/0451',
      kraPin: 'A987654321B',
      businessType: BusinessType.TRADER,
      locationId: null,
      facilityAddress: 'Hola Town',
      unverifiedOfferCeiling: 50_000,
      createdAt: '2026-08-28T14:30:00.000Z',
      updatedAt: NOW,
    },
  },

  /* ---------------- Veterinary officer ---------------- */
  {
    password: 'Vet12345',
    profile: profile(5, {
      role: UserRole.VET_OFFICER,
      fullName: 'Dr Omar Hassan',
      phone: '+254756789012',
      email: 'o.hassan@tanariver.go.ke',
      emailVerifiedAt: NOW,
    }),
    vet: {
      profileId: uid(5),
      registrationNumber: 'KVB/2019/4471',
      practiceLicenceNumber: 'TRC/VET/2026/018',
      assignedLocationIds: [],
      inspectionsCompleted: 76,
      createdAt: '2026-01-11T07:40:00.000Z',
      updatedAt: NOW,
    },
  },

  /* ---------------- Meat processor ---------------- */
  {
    password: 'Process123',
    profile: profile(6, {
      role: UserRole.PROCESSOR,
      fullName: 'Fatuma Noor',
      phone: '+254767890123',
      email: 'fatuma@buraabattoir.co.ke',
      emailVerifiedAt: NOW,
      averageRating: 4.6,
      completedTransactions: 52,
      locationId: HIRIMANI_WARD,
      locationPath: locationPathFor(HIRIMANI_WARD),
    }),
    business: {
      profileId: uid(6),
      businessName: 'Bura Modern Abattoir',
      licenceNumber: 'TRC/ABT/2023/0031',
      kraPin: 'A445566778C',
      businessType: BusinessType.ABATTOIR,
      locationId: null,
      facilityAddress: 'Bura Town, industrial area',
      unverifiedOfferCeiling: null,
      createdAt: '2025-11-04T06:15:00.000Z',
      updatedAt: NOW,
    },
  },

  /* ---------------- Administrator ---------------- */
  {
    password: 'Admin123',
    profile: profile(7, {
      role: UserRole.ADMIN,
      fullName: 'Grace Wanjiku',
      phone: '+254778901234',
      email: 'g.wanjiku@tanariver.go.ke',
      emailVerifiedAt: NOW,
      locationId: null,
      locationPath: {
        county: 'Tana River',
        subCounty: null,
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

function describe(account: MockAccount): string {
  if (account.business !== undefined) return account.business.businessName;
  if (account.vet !== undefined) return `Reg. ${account.vet.registrationNumber}`;
  if (account.farmer !== undefined) {
    return `${account.farmer.declaredHerdSize ?? 0} animals · ${account.profile.locationPath?.ward ?? ''}`;
  }
  return 'Tana River County';
}

export const DEMO_CREDENTIALS: readonly DemoCredential[] = MOCK_ACCOUNTS.map((a) => ({
  label: a.profile.fullName,
  subtitle: describe(a),
  phone: a.profile.phone,
  password: a.password,
  role: a.profile.role,
  verified: a.profile.verificationStatus === VerificationStatus.VERIFIED,
}));

/** The OTP the mock always accepts — fixed so a demo never stalls on an SMS. */
export const MOCK_OTP = '123456';
