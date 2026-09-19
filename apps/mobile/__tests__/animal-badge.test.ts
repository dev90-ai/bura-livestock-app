/**
 * The badge an animal wears in a list.
 *
 * `OFFER_PENDING` means two different things and the enum cannot tell them
 * apart: somebody has bid, and somebody's bid was accepted. The animal sits in
 * the second of those from the handshake until the buyer confirms it arrived,
 * and for all of that time a row reading "Offer pending" invited an offer the
 * database would refuse — while the same row was marked SOLD an inch to its
 * right.
 */

import {
  ANIMAL_STATUS_PRESENTATION,
  AnimalStatus,
  animalStatusPresentation,
} from '@bura/core';

const SOLD = ANIMAL_STATUS_PRESENTATION[AnimalStatus.SOLD];

describe('animalStatusPresentation', () => {
  describe('an agreed sale reads as sold', () => {
    it.each([AnimalStatus.OFFER_PENDING, AnimalStatus.AVAILABLE_FOR_SALE])(
      '%s with an agreed sale',
      (status) => {
        expect(animalStatusPresentation(status, true)).toBe(SOLD);
      },
    );

    it('never says offer pending once the sale is agreed', () => {
      expect(animalStatusPresentation(AnimalStatus.OFFER_PENDING, true).labelKey).not.toBe(
        ANIMAL_STATUS_PRESENTATION[AnimalStatus.OFFER_PENDING].labelKey,
      );
    });
  });

  describe('an offer that is only an offer still reads as one', () => {
    it('keeps offer pending while nothing has been accepted', () => {
      expect(animalStatusPresentation(AnimalStatus.OFFER_PENDING, false)).toBe(
        ANIMAL_STATUS_PRESENTATION[AnimalStatus.OFFER_PENDING],
      );
    });

    it('defaults to not-agreed, so a caller that knows nothing changes nothing', () => {
      expect(animalStatusPresentation(AnimalStatus.OFFER_PENDING)).toBe(
        ANIMAL_STATUS_PRESENTATION[AnimalStatus.OFFER_PENDING],
      );
    });
  });

  describe('every other status is left alone', () => {
    const untouched = Object.values(AnimalStatus).filter(
      (s) => s !== AnimalStatus.OFFER_PENDING && s !== AnimalStatus.AVAILABLE_FOR_SALE,
    );

    it.each(untouched)('%s is unchanged by an agreed sale', (status) => {
      expect(animalStatusPresentation(status, true)).toBe(ANIMAL_STATUS_PRESENTATION[status]);
    });

    it('covers every status in the enum', () => {
      for (const status of Object.values(AnimalStatus)) {
        expect(animalStatusPresentation(status, false)).toBeDefined();
      }
    });
  });
});
