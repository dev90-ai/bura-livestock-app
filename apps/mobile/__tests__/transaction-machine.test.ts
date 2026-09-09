/**
 * Transaction state machine.
 *
 * These tests assert the *shape* of the machine rather than re-listing its
 * edges, so they stay meaningful as the machine grows: reachability, no orphan
 * states, terminal states really terminal, and — the security-relevant part —
 * that money and ownership moves are reserved to SYSTEM.
 *
 * When the database lands in phase 17, an integration suite runs the same edge
 * list against `fn_transaction_transition` and asserts the two agree.
 */

import {
  INITIAL_TRANSACTION_STATE,
  TERMINAL_TRANSACTION_STATES,
  TRANSACTION_TRANSITIONS,
  TransactionActor,
  TransactionStatus,
  availableActions,
  canTransition,
  findTransition,
  isTerminal,
  transitionsFrom,
} from '@bura/core';

const ALL_STATUSES = Object.values(TransactionStatus);

describe('transaction state machine', () => {
  describe('structure', () => {
    it('starts at OFFER_MADE, because a transaction does not exist before an offer', () => {
      expect(INITIAL_TRANSACTION_STATE).toBe(TransactionStatus.OFFER_MADE);
    });

    it('gives every transition at least one authorised actor', () => {
      for (const transition of TRANSACTION_TRANSITIONS) {
        expect(transition.actors.length).toBeGreaterThan(0);
      }
    });

    it('explains every transition', () => {
      for (const transition of TRANSACTION_TRANSITIONS) {
        expect(transition.reason.length).toBeGreaterThan(0);
      }
    });

    it('never declares an edge out of a terminal state', () => {
      for (const terminal of TERMINAL_TRANSACTION_STATES) {
        expect(transitionsFrom(terminal)).toHaveLength(0);
      }
    });

    it('leaves no state unreachable from the initial state', () => {
      const reachable = new Set<TransactionStatus>([INITIAL_TRANSACTION_STATE]);
      const queue: TransactionStatus[] = [INITIAL_TRANSACTION_STATE];

      while (queue.length > 0) {
        const current = queue.shift() as TransactionStatus;
        for (const transition of transitionsFrom(current)) {
          if (!reachable.has(transition.to)) {
            reachable.add(transition.to);
            queue.push(transition.to);
          }
        }
      }

      const unreachable = ALL_STATUSES.filter((status) => !reachable.has(status));
      expect(unreachable).toEqual([]);
    });

    it('lets every non-terminal state reach a terminal one', () => {
      // A state that can be entered but never resolved would strand a
      // transaction, and with it an escrowed payment.
      for (const status of ALL_STATUSES) {
        if (isTerminal(status)) continue;

        const seen = new Set<TransactionStatus>([status]);
        const queue: TransactionStatus[] = [status];
        let reachesTerminal = false;

        while (queue.length > 0 && !reachesTerminal) {
          const current = queue.shift() as TransactionStatus;
          for (const transition of transitionsFrom(current)) {
            if (isTerminal(transition.to)) {
              reachesTerminal = true;
              break;
            }
            if (!seen.has(transition.to)) {
              seen.add(transition.to);
              queue.push(transition.to);
            }
          }
        }

        expect({ status, reachesTerminal }).toEqual({ status, reachesTerminal: true });
      }
    });
  });

  describe('authorisation', () => {
    it('reserves payment confirmation to SYSTEM', () => {
      // The Daraja callback is the source of truth. A buyer who could assert
      // PAYMENT_CONFIRMED from a patched client would take an animal for free.
      const from = TransactionStatus.PAYMENT_PENDING;
      const to = TransactionStatus.PAYMENT_CONFIRMED;

      expect(canTransition(from, to, TransactionActor.SYSTEM)).toBe(true);
      expect(canTransition(from, to, TransactionActor.BUYER)).toBe(false);
      expect(canTransition(from, to, TransactionActor.SELLER)).toBe(false);
      expect(canTransition(from, to, TransactionActor.ADMIN)).toBe(false);
    });

    it('reserves ownership transfer to SYSTEM', () => {
      const from = TransactionStatus.PAYMENT_CONFIRMED;
      const to = TransactionStatus.OWNERSHIP_TRANSFERRED;

      expect(canTransition(from, to, TransactionActor.SYSTEM)).toBe(true);
      expect(canTransition(from, to, TransactionActor.BUYER)).toBe(false);
      expect(canTransition(from, to, TransactionActor.SELLER)).toBe(false);
    });

    it('does not let a buyer accept their own offer', () => {
      expect(
        canTransition(
          TransactionStatus.OFFER_MADE,
          TransactionStatus.OFFER_ACCEPTED,
          TransactionActor.BUYER,
        ),
      ).toBe(false);
      expect(
        canTransition(
          TransactionStatus.OFFER_MADE,
          TransactionStatus.OFFER_ACCEPTED,
          TransactionActor.SELLER,
        ),
      ).toBe(true);
    });

    it('lets either party accept a counter-offer, since either may have received it', () => {
      for (const actor of [TransactionActor.SELLER, TransactionActor.BUYER]) {
        expect(
          canTransition(
            TransactionStatus.OFFER_COUNTERED,
            TransactionStatus.OFFER_ACCEPTED,
            actor,
          ),
        ).toBe(true);
      }
    });

    it('reserves dispute resolution to an administrator', () => {
      const from = TransactionStatus.DISPUTED;
      const to = TransactionStatus.RESOLVED;

      expect(canTransition(from, to, TransactionActor.ADMIN)).toBe(true);
      expect(canTransition(from, to, TransactionActor.BUYER)).toBe(false);
      expect(canTransition(from, to, TransactionActor.SELLER)).toBe(false);
      expect(canTransition(from, to, TransactionActor.SYSTEM)).toBe(false);
    });

    it('reserves offer expiry to SYSTEM', () => {
      expect(
        canTransition(
          TransactionStatus.OFFER_MADE,
          TransactionStatus.OFFER_EXPIRED,
          TransactionActor.SYSTEM,
        ),
      ).toBe(true);
      expect(
        canTransition(
          TransactionStatus.OFFER_MADE,
          TransactionStatus.OFFER_EXPIRED,
          TransactionActor.SELLER,
        ),
      ).toBe(false);
    });
  });

  describe('guards', () => {
    it('guards every acceptance against a competing acceptance', () => {
      // Rule 5: an animal may have only one accepted offer at a time.
      const acceptances = TRANSACTION_TRANSITIONS.filter(
        (t) => t.to === TransactionStatus.OFFER_ACCEPTED,
      );
      expect(acceptances.length).toBeGreaterThan(0);

      for (const transition of acceptances) {
        expect(transition.guards).toContain('NO_COMPETING_ACCEPTANCE');
        expect(transition.guards).toContain('ANIMAL_TRANSACTABLE');
        expect(transition.guards).toContain('SELLER_STILL_OWNS');
      }
    });

    it('guards every acceptance against an unelapsed withdrawal period', () => {
      const acceptances = TRANSACTION_TRANSITIONS.filter(
        (t) => t.to === TransactionStatus.OFFER_ACCEPTED,
      );
      for (const transition of acceptances) {
        expect(transition.guards).toContain('WITHDRAWAL_PERIOD_ELAPSED');
      }
    });

    it('requires an approved permit before transit', () => {
      // Rule 11: Kenyan livestock movement legally requires a permit.
      const transition = findTransition(
        TransactionStatus.OWNERSHIP_TRANSFERRED,
        TransactionStatus.IN_TRANSIT,
        TransactionActor.BUYER,
      );
      expect(transition).not.toBeNull();
      expect(transition?.guards).toContain('APPROVED_PERMIT_EXISTS');
    });

    it('requires a confirmed callback before payment can be confirmed', () => {
      const transition = findTransition(
        TransactionStatus.PAYMENT_PENDING,
        TransactionStatus.PAYMENT_CONFIRMED,
        TransactionActor.SYSTEM,
      );
      expect(transition?.guards).toContain('PAYMENT_CALLBACK_CONFIRMED');
    });
  });

  describe('the happy path of the brief', () => {
    it('walks offer to completion via transit and a processor', () => {
      const journey: readonly [TransactionStatus, TransactionStatus, TransactionActor][] = [
        [
          TransactionStatus.OFFER_MADE,
          TransactionStatus.OFFER_COUNTERED,
          TransactionActor.SELLER,
        ],
        [
          TransactionStatus.OFFER_COUNTERED,
          TransactionStatus.OFFER_ACCEPTED,
          TransactionActor.BUYER,
        ],
        [
          TransactionStatus.OFFER_ACCEPTED,
          TransactionStatus.PAYMENT_PENDING,
          TransactionActor.BUYER,
        ],
        [
          TransactionStatus.PAYMENT_PENDING,
          TransactionStatus.PAYMENT_CONFIRMED,
          TransactionActor.SYSTEM,
        ],
        [
          TransactionStatus.PAYMENT_CONFIRMED,
          TransactionStatus.OWNERSHIP_TRANSFERRED,
          TransactionActor.SYSTEM,
        ],
        [
          TransactionStatus.OWNERSHIP_TRANSFERRED,
          TransactionStatus.IN_TRANSIT,
          TransactionActor.BUYER,
        ],
        [
          TransactionStatus.IN_TRANSIT,
          TransactionStatus.RECEIVED_BY_PROCESSOR,
          TransactionActor.BUYER,
        ],
        [
          TransactionStatus.RECEIVED_BY_PROCESSOR,
          TransactionStatus.COMPLETED,
          TransactionActor.BUYER,
        ],
      ];

      for (const [from, to, actor] of journey) {
        expect({ from, to, actor, allowed: canTransition(from, to, actor) }).toEqual({
          from,
          to,
          actor,
          allowed: true,
        });
      }
    });

    it('offers a seller no actions once the sale completes', () => {
      expect(availableActions(TransactionStatus.COMPLETED, TransactionActor.SELLER)).toEqual(
        [],
      );
    });
  });

  describe('illegal transitions', () => {
    it('refuses to skip payment entirely', () => {
      for (const actor of Object.values(TransactionActor)) {
        expect(
          canTransition(
            TransactionStatus.OFFER_ACCEPTED,
            TransactionStatus.OWNERSHIP_TRANSFERRED,
            actor,
          ),
        ).toBe(false);
      }
    });

    it('refuses to reopen a cancelled transaction', () => {
      for (const actor of Object.values(TransactionActor)) {
        for (const target of ALL_STATUSES) {
          expect(canTransition(TransactionStatus.CANCELLED, target, actor)).toBe(false);
        }
      }
    });

    it('refuses to move straight from an offer to completion', () => {
      for (const actor of Object.values(TransactionActor)) {
        expect(
          canTransition(
            TransactionStatus.OFFER_MADE,
            TransactionStatus.COMPLETED,
            actor,
          ),
        ).toBe(false);
      }
    });
  });
});
