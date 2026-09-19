/**
 * Status presentation contract (brief 5 and 16).
 *
 * A status badge is never colour alone. Every entry here carries a tone, an
 * icon and an i18n key, because a farmer reading this screen in direct Tana
 * sunlight may not be able to distinguish amber from green at all -- and a
 * colour-blind user never could.
 *
 * This module maps status values to *roles*. Resolving a role to an actual hex
 * value is `resolveTone`, which takes the active theme, so the same mapping
 * works in light and dark.
 */

import type { ColorTokens } from './tokens';
import {
  AnimalStatus,
  ListingStatus,
  OfferStatus,
  PermitStatus,
  ProcessingStatus,
  TransactionStatus,
  VerificationStatus,
} from '../domain/enums';

/** Visual weight of a status, independent of which enum it came from. */
export const StatusTone = {
  NEUTRAL: 'NEUTRAL',
  PRIMARY: 'PRIMARY',
  SUCCESS: 'SUCCESS',
  WARNING: 'WARNING',
  DANGER: 'DANGER',
  INFO: 'INFO',
  PROCESSING: 'PROCESSING',
  MUTED: 'MUTED',
} as const;
export type StatusTone = (typeof StatusTone)[keyof typeof StatusTone];

export interface ResolvedTone {
  /** Badge background. */
  readonly background: string;
  /** Text and icon colour, contrast-checked against `background`. */
  readonly foreground: string;
  /** Border, for outline-style badges and the timeline rail. */
  readonly border: string;
}

/**
 * Resolve a tone against the active theme.
 *
 * Note the deliberate use of `warningText` and `accentText` rather than the raw
 * hues: `#E0A500` on a pale tint fails AA at 13px, which is exactly the size a
 * badge uses.
 */
export function resolveTone(tone: StatusTone, colors: ColorTokens): ResolvedTone {
  switch (tone) {
    case StatusTone.PRIMARY:
      return {
        background: colors.actionPrimaryTint,
        foreground: colors.actionPrimary,
        border: colors.actionPrimary,
      };
    case StatusTone.SUCCESS:
      return {
        background: colors.successTint,
        foreground: colors.success,
        border: colors.success,
      };
    case StatusTone.WARNING:
      return {
        background: colors.warningTint,
        foreground: colors.warningText,
        border: colors.warning,
      };
    case StatusTone.DANGER:
      return {
        background: colors.dangerTint,
        foreground: colors.dangerText,
        border: colors.danger,
      };
    case StatusTone.INFO:
      return {
        background: colors.infoTint,
        foreground: colors.infoText,
        border: colors.info,
      };
    case StatusTone.PROCESSING:
      return {
        background: colors.processingTint,
        foreground: colors.processing,
        border: colors.processing,
      };
    case StatusTone.MUTED:
      return {
        background: colors.background,
        foreground: colors.textMuted,
        border: colors.border,
      };
    case StatusTone.NEUTRAL:
      return {
        background: colors.surfaceSelected,
        foreground: colors.textSecondary,
        border: colors.border,
      };
  }
}

/** How one status value should be presented. */
export interface StatusPresentation {
  readonly tone: StatusTone;
  /** Ionicons glyph name. */
  readonly icon: string;
  /** i18n key resolving to a short, sentence-case label. */
  readonly labelKey: string;
}

const T = StatusTone;

/** Brief 5's badge mapping, made explicit and total. */
export const ANIMAL_STATUS_PRESENTATION: Readonly<
  Record<AnimalStatus, StatusPresentation>
> = {
  [AnimalStatus.REGISTERED]: {
    tone: T.NEUTRAL,
    icon: 'document-text-outline',
    labelKey: 'status.animal.registered',
  },
  [AnimalStatus.VERIFIED]: {
    tone: T.SUCCESS,
    icon: 'shield-checkmark',
    labelKey: 'status.animal.verified',
  },
  [AnimalStatus.AVAILABLE_FOR_SALE]: {
    tone: T.PRIMARY,
    icon: 'pricetag',
    labelKey: 'status.animal.availableForSale',
  },
  [AnimalStatus.OFFER_PENDING]: {
    tone: T.WARNING,
    icon: 'chatbubble-ellipses',
    labelKey: 'status.animal.offerPending',
  },
  [AnimalStatus.SOLD]: {
    tone: T.INFO,
    icon: 'checkmark-done',
    labelKey: 'status.animal.sold',
  },
  [AnimalStatus.IN_TRANSIT]: {
    tone: T.INFO,
    icon: 'navigate',
    labelKey: 'status.animal.inTransit',
  },
  [AnimalStatus.RECEIVED]: {
    tone: T.PROCESSING,
    icon: 'business',
    labelKey: 'status.animal.received',
  },
  [AnimalStatus.SLAUGHTERED]: {
    tone: T.PROCESSING,
    icon: 'cut',
    labelKey: 'status.animal.slaughtered',
  },
  [AnimalStatus.PROCESSED]: {
    tone: T.PROCESSING,
    icon: 'cube',
    labelKey: 'status.animal.processed',
  },
  [AnimalStatus.FLAGGED]: {
    tone: T.DANGER,
    icon: 'flag',
    labelKey: 'status.animal.flagged',
  },
  [AnimalStatus.STOLEN]: {
    tone: T.DANGER,
    icon: 'alert-circle',
    labelKey: 'status.animal.stolen',
  },
  [AnimalStatus.DECEASED]: {
    tone: T.MUTED,
    icon: 'remove-circle-outline',
    labelKey: 'status.animal.deceased',
  },
  [AnimalStatus.ARCHIVED]: {
    tone: T.MUTED,
    icon: 'archive-outline',
    labelKey: 'status.animal.archived',
  },
};

/**
 * The badge for an animal, which is not the badge for its status alone.
 *
 * `OFFER_PENDING` carries two meanings a seller would never confuse but the
 * enum cannot tell apart: somebody has bid, and somebody's bid was accepted.
 * The animal sits in the second of those from the handshake until the buyer
 * confirms the animal reached them, which is hours or days, and for all that
 * time a row saying "Offer pending" invited an offer that the database would
 * refuse -- while the same row was marked SOLD an inch to its right.
 *
 * An agreed sale therefore reads as sold everywhere, in every role. What is
 * left to do about it differs by who is looking, and that belongs on their own
 * screen rather than in the badge.
 */
export function animalStatusPresentation(
  status: AnimalStatus,
  saleAgreed = false,
): StatusPresentation {
  if (saleAgreed && (status === AnimalStatus.AVAILABLE_FOR_SALE || status === AnimalStatus.OFFER_PENDING)) {
    return ANIMAL_STATUS_PRESENTATION[AnimalStatus.SOLD];
  }
  return ANIMAL_STATUS_PRESENTATION[status];
}


export const VERIFICATION_STATUS_PRESENTATION: Readonly<
  Record<VerificationStatus, StatusPresentation>
> = {
  [VerificationStatus.UNVERIFIED]: {
    tone: T.NEUTRAL,
    icon: 'ellipse-outline',
    labelKey: 'status.verification.unverified',
  },
  [VerificationStatus.PENDING]: {
    tone: T.WARNING,
    icon: 'hourglass-outline',
    labelKey: 'status.verification.pending',
  },
  [VerificationStatus.VERIFIED]: {
    tone: T.SUCCESS,
    icon: 'shield-checkmark',
    labelKey: 'status.verification.verified',
  },
  [VerificationStatus.REJECTED]: {
    tone: T.DANGER,
    icon: 'close-circle',
    labelKey: 'status.verification.rejected',
  },
  [VerificationStatus.EXPIRED]: {
    tone: T.MUTED,
    icon: 'time-outline',
    labelKey: 'status.verification.expired',
  },
};

export const LISTING_STATUS_PRESENTATION: Readonly<
  Record<ListingStatus, StatusPresentation>
> = {
  [ListingStatus.DRAFT]: {
    tone: T.MUTED,
    icon: 'create-outline',
    labelKey: 'status.listing.draft',
  },
  [ListingStatus.ACTIVE]: {
    tone: T.PRIMARY,
    icon: 'pricetag',
    labelKey: 'status.listing.active',
  },
  [ListingStatus.RESERVED]: {
    tone: T.WARNING,
    icon: 'lock-closed',
    labelKey: 'status.listing.reserved',
  },
  [ListingStatus.SOLD]: {
    tone: T.INFO,
    icon: 'checkmark-done',
    labelKey: 'status.listing.sold',
  },
  [ListingStatus.WITHDRAWN]: {
    tone: T.MUTED,
    icon: 'eye-off-outline',
    labelKey: 'status.listing.withdrawn',
  },
  [ListingStatus.EXPIRED]: {
    tone: T.MUTED,
    icon: 'time-outline',
    labelKey: 'status.listing.expired',
  },
};

export const OFFER_STATUS_PRESENTATION: Readonly<Record<OfferStatus, StatusPresentation>> = {
  [OfferStatus.PENDING]: {
    tone: T.WARNING,
    icon: 'hourglass-outline',
    labelKey: 'status.offer.pending',
  },
  [OfferStatus.COUNTERED]: {
    tone: T.INFO,
    icon: 'swap-horizontal',
    labelKey: 'status.offer.countered',
  },
  [OfferStatus.ACCEPTED]: {
    tone: T.SUCCESS,
    icon: 'checkmark-circle',
    labelKey: 'status.offer.accepted',
  },
  [OfferStatus.REJECTED]: {
    tone: T.DANGER,
    icon: 'close-circle',
    labelKey: 'status.offer.rejected',
  },
  [OfferStatus.WITHDRAWN]: {
    tone: T.MUTED,
    icon: 'arrow-undo-outline',
    labelKey: 'status.offer.withdrawn',
  },
  [OfferStatus.EXPIRED]: {
    tone: T.MUTED,
    icon: 'time-outline',
    labelKey: 'status.offer.expired',
  },
  [OfferStatus.SUPERSEDED]: {
    tone: T.MUTED,
    icon: 'layers-outline',
    labelKey: 'status.offer.superseded',
  },
};

export const TRANSACTION_STATUS_PRESENTATION: Readonly<
  Record<TransactionStatus, StatusPresentation>
> = {
  [TransactionStatus.OFFER_MADE]: {
    tone: T.WARNING,
    icon: 'chatbubble-ellipses',
    labelKey: 'status.transaction.offerMade',
  },
  [TransactionStatus.OFFER_COUNTERED]: {
    tone: T.INFO,
    icon: 'swap-horizontal',
    labelKey: 'status.transaction.offerCountered',
  },
  [TransactionStatus.OFFER_ACCEPTED]: {
    tone: T.SUCCESS,
    icon: 'checkmark-circle',
    labelKey: 'status.transaction.offerAccepted',
  },
  [TransactionStatus.PAYMENT_PENDING]: {
    tone: T.WARNING,
    icon: 'phone-portrait-outline',
    labelKey: 'status.transaction.paymentPending',
  },
  [TransactionStatus.PAYMENT_CONFIRMED]: {
    tone: T.SUCCESS,
    icon: 'cash',
    labelKey: 'status.transaction.paymentConfirmed',
  },
  [TransactionStatus.OWNERSHIP_TRANSFERRED]: {
    tone: T.PRIMARY,
    icon: 'people',
    labelKey: 'status.transaction.ownershipTransferred',
  },
  [TransactionStatus.IN_TRANSIT]: {
    tone: T.INFO,
    icon: 'navigate',
    labelKey: 'status.transaction.inTransit',
  },
  [TransactionStatus.RECEIVED_BY_PROCESSOR]: {
    tone: T.PROCESSING,
    icon: 'business',
    labelKey: 'status.transaction.receivedByProcessor',
  },
  [TransactionStatus.COMPLETED]: {
    tone: T.SUCCESS,
    icon: 'checkmark-done-circle',
    labelKey: 'status.transaction.completed',
  },
  [TransactionStatus.OFFER_REJECTED]: {
    tone: T.DANGER,
    icon: 'close-circle',
    labelKey: 'status.transaction.offerRejected',
  },
  [TransactionStatus.OFFER_EXPIRED]: {
    tone: T.MUTED,
    icon: 'time-outline',
    labelKey: 'status.transaction.offerExpired',
  },
  [TransactionStatus.CANCELLED]: {
    tone: T.MUTED,
    icon: 'ban-outline',
    labelKey: 'status.transaction.cancelled',
  },
  [TransactionStatus.DISPUTED]: {
    tone: T.DANGER,
    icon: 'warning',
    labelKey: 'status.transaction.disputed',
  },
  [TransactionStatus.RESOLVED]: {
    tone: T.INFO,
    icon: 'hammer',
    labelKey: 'status.transaction.resolved',
  },
};

export const PERMIT_STATUS_PRESENTATION: Readonly<Record<PermitStatus, StatusPresentation>> = {
  [PermitStatus.REQUESTED]: {
    tone: T.WARNING,
    icon: 'hourglass-outline',
    labelKey: 'status.permit.requested',
  },
  [PermitStatus.APPROVED]: {
    tone: T.SUCCESS,
    icon: 'shield-checkmark',
    labelKey: 'status.permit.approved',
  },
  [PermitStatus.CONDITIONAL]: {
    tone: T.WARNING,
    icon: 'alert-circle-outline',
    labelKey: 'status.permit.conditional',
  },
  [PermitStatus.REJECTED]: {
    tone: T.DANGER,
    icon: 'close-circle',
    labelKey: 'status.permit.rejected',
  },
  [PermitStatus.IN_USE]: {
    tone: T.INFO,
    icon: 'navigate',
    labelKey: 'status.permit.inUse',
  },
  [PermitStatus.COMPLETED]: {
    tone: T.NEUTRAL,
    icon: 'checkmark-done',
    labelKey: 'status.permit.completed',
  },
  [PermitStatus.EXPIRED]: {
    tone: T.MUTED,
    icon: 'time-outline',
    labelKey: 'status.permit.expired',
  },
  [PermitStatus.REVOKED]: {
    tone: T.DANGER,
    icon: 'ban',
    labelKey: 'status.permit.revoked',
  },
};

export const PROCESSING_STATUS_PRESENTATION: Readonly<
  Record<ProcessingStatus, StatusPresentation>
> = {
  [ProcessingStatus.RECEIVED]: {
    tone: T.PROCESSING,
    icon: 'enter-outline',
    labelKey: 'status.processing.received',
  },
  [ProcessingStatus.ANTE_MORTEM_PASSED]: {
    tone: T.SUCCESS,
    icon: 'checkmark-circle',
    labelKey: 'status.processing.anteMortemPassed',
  },
  [ProcessingStatus.ANTE_MORTEM_REJECTED]: {
    tone: T.DANGER,
    icon: 'close-circle',
    labelKey: 'status.processing.anteMortemRejected',
  },
  [ProcessingStatus.SLAUGHTERED]: {
    tone: T.PROCESSING,
    icon: 'cut',
    labelKey: 'status.processing.slaughtered',
  },
  [ProcessingStatus.POST_MORTEM_PASSED]: {
    tone: T.SUCCESS,
    icon: 'ribbon',
    labelKey: 'status.processing.postMortemPassed',
  },
  [ProcessingStatus.POST_MORTEM_CONDEMNED]: {
    tone: T.DANGER,
    icon: 'trash',
    labelKey: 'status.processing.postMortemCondemned',
  },
  [ProcessingStatus.PROCESSED]: {
    tone: T.PROCESSING,
    icon: 'cube',
    labelKey: 'status.processing.processed',
  },
  [ProcessingStatus.DISPATCHED]: {
    tone: T.INFO,
    icon: 'send',
    labelKey: 'status.processing.dispatched',
  },
};
