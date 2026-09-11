/**
 * The report is a document people print, sign and hand to somebody.
 *
 * These assertions cover the two things that would embarrass it: figures that
 * disagree with the app, and a name that breaks the layout. The second is a
 * real risk — `fullName` is user-controlled text going straight into HTML.
 */

import { ANIMAL_COLUMNS, animalRow, buildReport, formatAge, formatMoney } from '@/features/reports/buildReport';
import { ALL_ANIMALS, animalsOf } from '@/api/mock/db';
import { demoOwnerId } from '@/api/mock/identity';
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
      sections: [{ heading: 'Herd', columns: [...ANIMAL_COLUMNS], rows: [animalRow(ALL_ANIMALS[0]!)] }],
    });
    expect(withRows.html).toContain('<table>');
    expect(withRows.html).toContain(ALL_ANIMALS[0]!.code);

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
 * The report must contain the user's actual records.
 *
 * This is the regression that shipped: auth moved to Supabase while the herd
 * stayed keyed by fixture ids, so every owner-scoped lookup matched nothing and
 * the document came out with headings and no rows. An empty herd is a legal
 * state, so nothing threw — only reading the output catches it.
 */
describe('owner-scoped data reaches the document', () => {
  const supabaseProfile: Profile = {
    ...profileOf(UserRole.FARMER),
    // A real Supabase account id, which matches no fixture.
    id: '3f8c1e42-9b7a-4d2e-8f16-7c05a9e3b114' as Uuid,
    phone: '+254712345678',
  };

  it('resolves a signed-in account to its demo records by phone', () => {
    const resolved = demoOwnerId(supabaseProfile);
    expect(resolved).not.toBe(supabaseProfile.id);
    expect(animalsOf(resolved).length).toBeGreaterThan(0);
  });

  it('puts every animal the farmer owns into the report', () => {
    const ownerId = demoOwnerId(supabaseProfile);
    const herd = animalsOf(ownerId);
    expect(herd.length).toBeGreaterThan(0);

    const { html } = buildReport({
      profile: supabaseProfile,
      sections: [{ heading: 'Livestock', columns: [...ANIMAL_COLUMNS], rows: herd.map(animalRow) }],
    });

    for (const animal of herd) expect(html).toContain(animal.code);
    expect(html).toContain('<table>');
  });

  it('falls back to the account id when there is no demo counterpart', () => {
    const stranger: Profile = { ...supabaseProfile, phone: '+254700000000' };
    expect(demoOwnerId(stranger)).toBe(stranger.id);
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
    for (const animal of ALL_ANIMALS) {
      expect(animalRow(animal)).toHaveLength(ANIMAL_COLUMNS.length);
    }
  });
});
