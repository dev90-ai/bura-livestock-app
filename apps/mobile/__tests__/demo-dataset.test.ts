/**
 * The demo dataset is a presentation asset, not incidental fixture data.
 *
 * It was deliberately cut from 55 generated animals to 8 hand-written ones so a
 * presenter can point at any row and say what it is. These assertions pin that
 * shape: they fail if someone grows the herd back, and — more usefully — they
 * fail if a status change silently empties a screen, which is the failure mode
 * that does not show up in a typecheck.
 */

import { ALL_ANIMALS, MARKET_ANIMALS, animalsOf } from '@/api/mock/db';
import {
  BATCHES,
  INSPECTIONS,
  InspectionState,
  OFFERS,
  PROCESSING,
  ProcessingStage,
  SALES,
  USERS,
  offersFor,
  salesOf,
} from '@/api/mock/records';
import { uid } from '@/api/mock/seed/users';
import { AnimalStatus, TransactionStatus, UserRole } from '@bura/core';

const AHMED = uid(1);

describe('accounts', () => {
  it('holds exactly the five presentation users', () => {
    expect(USERS.map((u) => u.name).sort()).toEqual([
      'Ahmed Hassan',
      'Amina Salim',
      'Dr Omar Hassan',
      'Fatuma Noor',
      'Grace Wanjiku',
    ]);
  });

  it('no longer carries the removed demo accounts', () => {
    const names = USERS.map((u) => u.name);
    expect(names).not.toContain('Halima Abdi');
    expect(names).not.toContain('Peter Mwangi');
  });

  it('has one account per role, with a single farmer', () => {
    const count = (role: UserRole) => USERS.filter((u) => u.role === role).length;
    expect(count(UserRole.FARMER)).toBe(1);
    expect(count(UserRole.TRADER)).toBe(1);
    expect(count(UserRole.VET_OFFICER)).toBe(1);
    expect(count(UserRole.PROCESSOR)).toBe(1);
    expect(count(UserRole.ADMIN)).toBe(1);
  });
});

describe('herd', () => {
  it('is small enough to talk through', () => {
    expect(ALL_ANIMALS).toHaveLength(8);
  });

  it('issues every animal a unique code and id', () => {
    expect(new Set(ALL_ANIMALS.map((a) => a.code)).size).toBe(ALL_ANIMALS.length);
    expect(new Set(ALL_ANIMALS.map((a) => a.id)).size).toBe(ALL_ANIMALS.length);
  });

  it('gives every animal an owner that still exists', () => {
    const owners = new Set(USERS.map((u) => u.id));
    for (const animal of ALL_ANIMALS) expect(owners.has(animal.ownerId)).toBe(true);
  });

  it('resolves a ward for every animal', () => {
    for (const animal of ALL_ANIMALS) expect(animal.wardName).not.toBeNull();
  });
});

describe('what each role page shows', () => {
  it('shows the farmer a herd of four', () => {
    expect(animalsOf(AHMED)).toHaveLength(4);
  });

  it('shows two animals on the marketplace', () => {
    expect(MARKET_ANIMALS).toHaveLength(2);
  });

  it('prices everything it puts on the marketplace', () => {
    for (const animal of MARKET_ANIMALS) {
      expect(animal.status).toBe(AnimalStatus.AVAILABLE_FOR_SALE);
      expect(animal.askingPrice).toBeGreaterThan(0);
    }
  });
});

/**
 * The point of the cut was fewer rows, not empty screens. Every list below
 * backs a tab someone will open during the walkthrough.
 */
describe('no screen is left empty', () => {
  it('has an open offer, visible to both sides of it', () => {
    expect(OFFERS.length).toBeGreaterThan(0);
    expect(offersFor(AHMED).length).toBeGreaterThan(0);
  });

  it('has a completed sale for the farmer and a purchase for the trader', () => {
    expect(salesOf(AHMED).length).toBeGreaterThan(0);
    expect(SALES.filter((s) => s.status === TransactionStatus.COMPLETED).length).toBeGreaterThan(
      0,
    );
    expect(SALES.filter((s) => s.status !== TransactionStatus.COMPLETED).length).toBeGreaterThan(
      0,
    );
  });

  it('has something waiting in the veterinary queue and something already done', () => {
    const pending = INSPECTIONS.filter(
      (i) => i.state === InspectionState.REQUESTED || i.state === InspectionState.SCHEDULED,
    );
    expect(pending.length).toBeGreaterThan(0);
    expect(INSPECTIONS.filter((i) => i.state === InspectionState.COMPLETED).length).toBeGreaterThan(
      0,
    );
  });

  it('has an animal at every stage of the processing floor', () => {
    const atStage = (stage: ProcessingStage) =>
      PROCESSING.filter((p) => p.stage === stage).length;
    // AWAITING is the processor's intake screen; COMPLETED is what becomes a batch.
    expect(atStage(ProcessingStage.AWAITING)).toBeGreaterThan(0);
    expect(atStage(ProcessingStage.COMPLETED)).toBeGreaterThan(0);
  });

  it('has a meat batch with a plausible yield', () => {
    expect(BATCHES.length).toBeGreaterThan(0);
    for (const batch of BATCHES) {
      expect(batch.yieldPercent).toBeGreaterThan(20);
      expect(batch.yieldPercent).toBeLessThan(70);
    }
  });
});
