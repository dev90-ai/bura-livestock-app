/**
 * Every role's report must be a valid document, whether or not there is data.
 *
 * The earlier version of this file asserted that reports contained animals,
 * which was right while the app shipped a seeded herd. It no longer does: a new
 * county starts empty, and a report run on day one legitimately has nothing to
 * list.
 *
 * So the assertions moved. A report must still name its role, carry the county
 * letterhead, keep its tables rectangular, and say plainly that a section is
 * empty rather than printing a heading with silence underneath.
 */

import { sectionsFor } from '@/features/reports/reportSections';
import { buildReport } from '@/features/reports/buildReport';
import {
  AccountStatus,
  Language,
  UserRole,
  VerificationStatus,
  type Profile,
  type Uuid,
} from '@bura/core';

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
    updatedAt: '2026-09-18T06:00:00.000Z',
  };
}

describe.each(ACCOUNTS.map((a, i) => [a.name, a.role, i] as const))(
  '%s (%s)',
  (name, _role, index) => {
    const profile = signedInAs(index);
    const sections = sectionsFor(profile);
    const { html, title, fileName } = buildReport({ profile, sections });

    it('produces sections', () => {
      expect(sections.length).toBeGreaterThan(0);
    });

    it('is a complete, self-contained document', () => {
      expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
      expect(html.trimEnd().endsWith('</html>')).toBe(true);
      // A printed document must not depend on the network to render.
      expect(html).not.toMatch(/<(img|link|script)\b/);
    });

    it('names the role and the person', () => {
      expect(title.length).toBeGreaterThan(0);
      expect(html).toContain(name);
      expect(html).toContain('Tana River County');
      expect(fileName).toMatch(/\.pdf$/);
    });

    it('keeps every table rectangular', () => {
      for (const section of sections) {
        if (section.columns === undefined) continue;
        for (const row of section.rows ?? []) {
          expect(row).toHaveLength(section.columns.length);
        }
      }
    });

    /**
     * The failure this guards against is a heading with nothing under it and no
     * explanation — which reads as a broken export rather than an empty county.
     */
    it('says so when a section has nothing to list', () => {
      for (const section of sections) {
        if (section.columns === undefined) continue;
        if ((section.rows?.length ?? 0) > 0) continue;
        expect(section.emptyNote ?? '').not.toBe('');
      }
    });
  },
);

describe('an empty county', () => {
  it('still renders a farmer report rather than failing', () => {
    const profile = signedInAs(0);
    const { html } = buildReport({ profile, sections: sectionsFor(profile) });

    expect(html).toContain('Herd summary');
    // No animal codes, because there are no animals.
    expect(html).not.toMatch(/\b(COW|GOT|SHP|CML|DNK)-\d{6}\b/);
  });
});
