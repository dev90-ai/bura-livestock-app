/**
 * The report is a document people print, sign and hand to somebody.
 *
 * These assertions cover the two things that would embarrass it: figures that
 * disagree with the app, and a name that breaks the layout. The second is a
 * real risk — `fullName` is user-controlled text going straight into HTML.
 */

import { ANIMAL_COLUMNS, animalRow, buildReport, formatAge, formatMoney } from '@/features/reports/buildReport';
import { animalsOf } from '@/api/mock/db';
import { demoOwnerId } from '@/api/mock/identity';
import type { LivestockRow } from '@/api/livestock';
import {
  AccountStatus,
  Language,
  UserRole,
  VerificationStatus,
  type Profile,
  type Uuid,
} from '@bura/core';

function profileOf(role: Profile['role'], fullName = 'Ahmed Hassan'): Profile {
  return {
    id: 'u5e70000-0000-4000-8000-000000000001' as Uuid,
    role,
    fullName,
    phone: '+254712345678',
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

/** One animal, constructed for the test. Nothing is seeded any more. */
const sampleAnimal: LivestockRow = {
  id: 'an1ma100-0000-4000-8000-000000000001' as Uuid,
  code: 'GOT-000001' as LivestockRow['code'],
  ownerId: 'u5e70000-0000-4000-8000-000000000001' as Uuid,
  ownerName: 'Ahmed Hassan',
  ownerRole: 'FARMER',
  speciesKey: 'GOAT',
  breedName: 'Galla',
  sex: 'MALE' as LivestockRow['sex'],
  status: 'AVAILABLE_FOR_SALE' as LivestockRow['status'],
  verificationStatus: VerificationStatus.VERIFIED,
  estimatedAgeMonths: 32,
  weightKg: 41,
  primaryPhotoUrl: null,
  wardName: 'Chewele',
  locationId: null,
  colourMarkings: 'White with brown head',
  distinguishingFeatures: null,
  askingPrice: 17500,
  registeredAt: '2026-09-01T06:00:00.000Z',
  verifiedAt: null,
  saleAgreed: false,
};
describe('report document', () => {
  it('names the file after the role and the day', () => {
    const report = buildReport({ profile: profileOf(UserRole.FARMER), sections: [] });
    expect(report.fileName).toMatch(/^bura-farmer-report-\d{4}-\d{2}-\d{2}\.pdf$/);
  });

  it('titles each role differently', () => {
    const titles = [
      UserRole.FARMER,
      UserRole.TRADER,
      UserRole.VET_OFFICER,
      UserRole.PROCESSOR,
      UserRole.ADMIN,
    ].map((role) => buildReport({ profile: profileOf(role), sections: [] }).title);

    expect(new Set(titles).size).toBe(titles.length);
  });

  it('carries the county identity and the person it was prepared for', () => {
    const { html } = buildReport({ profile: profileOf(UserRole.FARMER), sections: [] });
    expect(html).toContain('Tana River County');
    expect(html).toContain('Ahmed Hassan');
    expect(html).toContain('+254712345678');
    expect(html).toContain('Chewele');
  });

  /**
   * The one that matters. A name is whatever the user typed at sign-up, and it
   * lands inside HTML that a renderer will execute.
   */
  it('escapes user-controlled text rather than emitting it as markup', () => {
    const nasty = '<script>alert(1)</script> & "quoted"';
    const { html } = buildReport({
      profile: profileOf(UserRole.FARMER, nasty),
      sections: [{ heading: 'Notes', columns: ['Note'], rows: [[nasty]] }],
    });

    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&amp;');
  });

  it('renders a table when there are rows and a note when there are none', () => {
    const withRows = buildReport({
      profile: profileOf(UserRole.FARMER),
      sections: [{ heading: 'Herd', columns: [...ANIMAL_COLUMNS], rows: [animalRow(sampleAnimal)] }],
    });
    expect(withRows.html).toContain('<table>');
    expect(withRows.html).toContain(sampleAnimal.code);

    const empty = buildReport({
      profile: profileOf(UserRole.FARMER),
      sections: [{ heading: 'Herd', columns: ['Tag'], rows: [], emptyNote: 'Nothing yet.' }],
    });
    expect(empty.html).not.toContain('<table>');
    expect(empty.html).toContain('Nothing yet.');
  });

  it('renders summary figures', () => {
    const { html } = buildReport({
      profile: profileOf(UserRole.ADMIN),
      sections: [{ heading: 'Overview', figures: [{ label: 'Animals', value: '8' }] }],
    });
    expect(html).toContain('Animals');
    expect(html).toContain('>8<');
  });

  it('is a complete HTML document', () => {
    const { html } = buildReport({ profile: profileOf(UserRole.ADMIN), sections: [] });
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html.trimEnd().endsWith('</html>')).toBe(true);
    // No external requests: a printed document must not depend on the network.
    expect(html).not.toMatch(/<(img|link|script)\b/);
  });
});

/**
 * A signed-in account still resolves to its own records.
 *
 * The bridge from a Supabase account id to demo data is what kept the mock
 * adapter usable after auth moved. Nothing is seeded now, so the assertion is
 * about the resolution itself rather than about rows coming back.
 */
describe('owner resolution', () => {
  const supabaseProfile: Profile = {
    ...profileOf(UserRole.FARMER),
    id: '3f8c1e42-9b7a-4d2e-8f16-7c05a9e3b114' as Uuid,
    phone: '+254712345678',
  };

  it('maps a signed-in account to its fixture counterpart by phone', () => {
    expect(demoOwnerId(supabaseProfile)).not.toBe(supabaseProfile.id);
  });

  it('falls back to the account id when there is no counterpart', () => {
    const stranger: Profile = { ...supabaseProfile, phone: '+254700000000' };
    expect(demoOwnerId(stranger)).toBe(stranger.id);
  });

  it('reports an empty herd, because nothing is seeded', () => {
    expect(animalsOf(demoOwnerId(supabaseProfile))).toHaveLength(0);
  });
});
describe('formatting', () => {
  it('formats money as Kenyan shillings', () => {
    expect(formatMoney(89000)).toBe('KSh 89,000');
  });

  it('formats age in years and months', () => {
    expect(formatAge(46)).toBe('3y 10m');
    expect(formatAge(24)).toBe('2y');
    expect(formatAge(7)).toBe('7m');
    expect(formatAge(null)).toBe('—');
  });

  it('produces one cell per animal column', () => {
    expect(animalRow(sampleAnimal)).toHaveLength(ANIMAL_COLUMNS.length);
  });
});
