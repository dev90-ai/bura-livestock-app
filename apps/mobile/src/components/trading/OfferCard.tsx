/**
 * One offer, with whatever the viewer is entitled to do about it.
 *
 * Both sides of a negotiation see this component. Which buttons appear is
 * derived from the offer itself -- who wrote it, and what state it is in --
 * rather than from a role prop, because the rule the backend enforces is
 * exactly that: the person who may answer an offer is the one who did not
 * write it.
 *
 * Buttons are hidden when the act would be refused, but hiding is a courtesy,
 * not the control. Every one of these calls is checked again in the database.
 */

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { StatusPill } from '@/components/ui/StatusPill';
import { Text } from '@/components/ui/Text';
import { useThemedStyles } from '@/theme/ThemeProvider';
import type { OfferRow } from '@/api/trading';
import { OFFER_STATUS_PRESENTATION, type OfferStatus, type Theme } from '@bura/core';
import { StyleSheet, View } from 'react-native';

export interface OfferCardProps {
  readonly offer: OfferRow;
  readonly viewerId: string | null;
  readonly busy?: boolean;
  readonly onAccept?: (offer: OfferRow) => void;
  readonly onReject?: (offer: OfferRow) => void;
  readonly onCounter?: (offer: OfferRow) => void;
  readonly onWithdraw?: (offer: OfferRow) => void;
  readonly onPress?: (offer: OfferRow) => void;
}

export function OfferCard({
  offer,
  viewerId,
  busy = false,
  onAccept,
  onReject,
  onCounter,
  onWithdraw,
  onPress,
}: OfferCardProps) {
  const styles = useThemedStyles(createStyles);

  const live = offer.status === 'PENDING' || offer.status === 'COUNTERED';
  // The backend records the author. The fallback covers rows written before
  // that column existed, where the status is still the best evidence.
  const author =
    offer.authorId ?? (offer.status === 'COUNTERED' ? offer.sellerId : offer.buyerId);
  const iWroteIt = author === viewerId;
  const iMayAnswer = live && !iWroteIt && (offer.buyerId === viewerId || offer.sellerId === viewerId);
  const iMayWithdraw = live && iWroteIt && offer.buyerId === viewerId;

  const counterparty =
    offer.buyerId === viewerId ? (offer.sellerName ?? 'the seller') : (offer.buyerName ?? 'a buyer');

  return (
    <Card style={styles.card} onPress={onPress === undefined ? undefined : () => onPress(offer)}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text variant="bodyLarge">{offer.animalCode}</Text>
          <Text variant="caption" color="muted">
            {offer.buyerId === viewerId ? 'Your offer to' : 'Offer from'} {counterparty}
          </Text>
        </View>
        <StatusPill presentation={OFFER_STATUS_PRESENTATION[offer.status as OfferStatus]} size="small" />
      </View>

      <Text variant="h3" style={styles.amount}>
        KSh {offer.amount.toLocaleString()}
      </Text>

      {offer.message !== null && offer.message !== '' ? (
        <Text variant="body" color="muted" style={styles.message}>
          “{offer.message}”
        </Text>
      ) : null}

      {iMayAnswer ? (
        <View style={styles.actions}>
          <Button
            label="Accept"
            size="medium"
            onPress={() => onAccept?.(offer)}
            disabled={busy}
            style={styles.action}
          />
          <Button
            label="Counter"
            size="medium"
            variant="secondary"
            onPress={() => onCounter?.(offer)}
            disabled={busy}
            style={styles.action}
          />
          <Button
            label="Reject"
            size="medium"
            variant="danger"
            onPress={() => onReject?.(offer)}
            disabled={busy}
            style={styles.action}
          />
        </View>
      ) : null}

      {iMayWithdraw ? (
        <View style={styles.actions}>
          <Button
            label="Withdraw offer"
            size="medium"
            variant="ghost"
            onPress={() => onWithdraw?.(offer)}
            disabled={busy}
          />
        </View>
      ) : null}

      {live && iWroteIt && !iMayWithdraw ? (
        <Text variant="caption" color="muted" style={styles.waiting}>
          Waiting for {counterparty} to reply.
        </Text>
      ) : null}
    </Card>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    card: { marginBottom: theme.spacing.md },
    header: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.sm },
    headerText: { flex: 1 },
    amount: { marginTop: theme.spacing.sm },
    message: { marginTop: theme.spacing.xs, fontStyle: 'italic' },
    actions: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.md,
    },
    action: { flex: 1 },
    waiting: { marginTop: theme.spacing.sm },
  });
