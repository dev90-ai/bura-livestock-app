/**
 * The app ships with no livestock data.
 *
 * It used to carry eight hand-written animals so every screen had something to
 * show before a backend existed. Once the register went live that became a
 * defect: a brand-new account looked like it already owned animals, seeded rows
 * sat in lists beside real ones with nothing to distinguish them, and a
 * dashboard could report "0 animals" while the feed beneath it named one.
 *
 * These assertions stop that coming back. Everything a user sees, a user put
 * there.
 */

import { ALL_ANIMALS, MARKET_ANIMALS } from '@/api/mock/db';
import { SEEDED_ANIMALS, SEEDED_COUNTERS } from '@/api/mock/seed/animals';
import { AUDIT, INSPECTIONS, OFFERS, PROCESSING, SALES, BATCHES, USERS } from '@/api/mock/records';
import { UserRole } from '@bura/core';

describe('no livestock ships with the app', () => {
  it('seeds no animals', () => {
    expect(SEEDED_ANIMALS).toHaveLength(0);
    expect(ALL_ANIMALS).toHaveLength(0);
  });

  it('starts every species code sequence from scratch', () => {
    expect(Object.keys(SEEDED_COUNTERS)).toHaveLength(0);
  });

  it('shows nothing on the marketplace', () => {
    expect(MARKET_ANIMALS).toHaveLength(0);
  });

  it('derives no offers, sales, inspections, processing or batches', () => {
    expect(OFFERS).toHaveLength(0);
    expect(SALES).toHaveLength(0);
    expect(INSPECTIONS).toHaveLength(0);
    expect(PROCESSING).toHaveLength(0);
    expect(BATCHES).toHaveLength(0);
  });

  /**
   * The audit log is the one screen whose entire value is that it records what
   * actually happened. Inventing entries there is indefensible.
   */
  it('invents no audit entries', () => {
    expect(AUDIT).toHaveLength(0);
  });
});

/**
 * Sign-in fixtures are a different thing from livestock data.
 *
 * They exist so the app can be opened at all with the mock adapter selected,
 * and they are never shown as county records — the admin console reads real
 * profiles. Keeping them is what lets the app run with no backend.
 */
describe('the mock adapter can still be signed into', () => {
  it('keeps one account per role', () => {
    const count = (role: UserRole) => USERS.filter((u) => u.role === role).length;

    expect(count(UserRole.FARMER)).toBe(1);
    expect(count(UserRole.TRADER)).toBe(1);
    expect(count(UserRole.VET_OFFICER)).toBe(1);
    expect(count(UserRole.PROCESSOR)).toBe(1);
    expect(count(UserRole.ADMIN)).toBe(1);
  });

  it('reports those accounts as owning nothing', () => {
    for (const user of USERS) {
      expect(user.animalCount).toBe(0);
    }
  });
});
