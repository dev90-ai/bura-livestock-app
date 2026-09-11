/**
 * Every role's report must actually contain that role's records.
 *
 * The failure this guards against is not a crash. When the herd lookup stopped
 * matching, the export still produced a valid, well-formed PDF — with headings,
 * a letterhead, and no rows. Nothing threw, because owning no animals is a
 * legitimate state. The only way to catch it is to read the output.
 */

import { sectionsFor } from '@/features/reports/useReport';
import { buildReport } from '@/features/reports/buildReport';
import { demoOwnerId } from '@/api/mock/identity';
import { animalsOf } from '@/api/mock/db';
import {
  AccountStatus,
  Language,
  UserRole,
  VerificationStatus,
  type Profile,
  type Uuid,
} from '@bura/core';

/** The five presentation accounts, as they arrive from Supabase: real ids. */
const ACCOUNTS: readonly { role: Profile['role']; name: string; phone: string }[] = [
  { role: UserRole.FARMER, name: 'Ahmed Hassan', phone: '+254712345678' },
  { role: UserRole.TRADER, name: 'Amina Salim', phone: '+254734567890' },
  { role: UserRole.VET_OFFICER, name: 'Dr Omar Hassan', phone: '+254756789012' },
  { role: UserRole.PROCESSOR, name: 'Fatuma Noor', phone: '+254767890123' },
  { role: UserRole.ADMIN, name: 'Grace Wanjiku', phone: '+254778901234' },
];

function signedInAs(index: number): Profile {
  const account = ACCOUNTS[index]!;
  return {
    // Deliberately an id no fixture uses, which is what Supabase issues.
    id: `9a7c${index}e42-9b7a-4d2e-8f16-7c05a9e3b11${index}` as Uuid,
    role: account.role,
    fullName: account.name,
    phone: account.phone,
    email: null,
    avatarUrl: null,
    accountStatus: AccountStatus.ACTIVE,
    verificationStatus: VerificationStatus.VERIFIED,
    phoneVerifiedAt: null,
    emailVerifiedAt: null,
    preferredLanguage: Language.EN,
    locationId: null,
    locationPath: { county: 'Tana River', subCounty: 'Bura', ward: 'Chewele', village: null },
    averageRating: null,
    completedTransactions: 0,
    createdAt: '2026-03-14T09:20:00.000Z',
    updatedAt: '2026-09-11T06:00:00.000Z',
  };
}

describe.each(ACCOUNTS.map((a, i) => [a.name, a.role, i] as const))(
  '%s (%s)',
  (_name, _role, index) => {
    const profile = signedInAs(index);
    const sections = sectionsFor(profile);

    it('produces sections', () => {
      expect(sections.length).toBeGreaterThan(0);
    });

    it('has data in them, not just headings', () => {
      const populated = sections.filter(
        (s) => (s.rows?.length ?? 0) > 0 || (s.figures?.length ?? 0) > 0,
      );
      expect(populated.length).toBeGreaterThan(0);
    });

    it('lists at least one animal somewhere in the document', () => {
      const { html } = buildReport({ profile, sections });
      const codes = html.match(/\b(COW|GOT|SHP|CML|DNK)-\d{6}\b/g) ?? [];
      expect(codes.length).toBeGreaterThan(0);
    });

    it('keeps every table rectangular', () => {
      for (const section of sections) {
        if (section.columns === undefined) continue;
        for (const row of section.rows ?? []) {
          expect(row).toHaveLength(section.columns.length);
        }
      }
    });
  },
);

describe('the farmer report specifically', () => {
  const profile = signedInAs(0);

  it('contains every animal in the signed-in farmer’s herd', () => {
    const herd = animalsOf(demoOwnerId(profile));
    expect(herd.length).toBeGreaterThan(0);

    const { html } = buildReport({ profile, sections: sectionsFor(profile) });
    for (const animal of herd) {
      expect(html).toContain(animal.code);
    }
  });

  it('reports a herd size that matches the inventory it lists', () => {
    const sections = sectionsFor(profile);
    const summary = sections.find((s) => s.heading === 'Herd summary');
    const inventory = sections.find((s) => s.heading === 'Livestock inventory');

    const stated = summary?.figures?.find((f) => f.label === 'Animals')?.value;
    expect(stated).toBe(String(inventory?.rows?.length ?? 0));
  });
});
