/**
 * One sale from the seller's side, with whatever they owe it as a button.
 *
 * Shared, because there is more than one kind of seller. A farmer sells to a
 * trader and a trader sells to an abattoir, and the two acts that finish those
 * sales are identical: say the money arrived, then hand the animal over. This
 * lived inside the farmer's screen until the trader turned out to need it and
 * had nothing — a trader could agree a sale, take payment, and then find no
 * way to release the animal, which left it sitting as "offer pending" for
 * everybody looking at it.
 */

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { StatusPill } from '@/components/ui/StatusPill';
import { Text } from '@/components/ui/Text';
import { nextStepFor } from '@/features/trading/useTrading';
import { useThemedStyles } from '@/theme/ThemeProvider';
import type { TransactionRow } from '@/api/trading';
import {
  TRANSACTION_STATUS_PRESENTATION,
  type TransactionStatus,
  type Theme,
} from '@bura/core';
import { StyleSheet, View } from 'react-native';

export function SaleCard({
  sale,
  viewerId,
  busy,
  onConfirmPayment,
  onTransfer,
  onPress,
}: {
  sale: TransactionRow;
  viewerId: string | null;
  busy: boolean;
  onConfirmPayment: () => void;
  onTransfer: () => void;
  onPress: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const step = nextStepFor(sale, viewerId);

  return (
    <Card style={styles.card} onPress={onPress}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text variant="bodyLarge">{sale.animalCode}</Text>
          <Text variant="caption" color="muted">
            to {sale.buyerName ?? 'the buyer'}
          </Text>
        </View>
        <StatusPill
          presentation={TRANSACTION_STATUS_PRESENTATION[sale.status as TransactionStatus]}
          size="small"
        />
      </View>

      <Text variant="h3" style={styles.amount}>
        KSh {sale.agreedPrice.toLocaleString()}
      </Text>

      {step.action === 'CONFIRM_PAYMENT' ? (
        <Button
          label="I have been paid"
          size="medium"
          icon="cash-outline"
          onPress={onConfirmPayment}
          disabled={busy}
          style={styles.action}
        />
      ) : step.action === 'TRANSFER' ? (
        <Button
          label="Hand the animal over"
          size="medium"
          icon="swap-horizontal"
          onPress={onTransfer}
          disabled={busy}
          style={styles.action}
        />
      ) : (
        <Text variant="caption" color="muted" style={styles.action}>
          {step.label}
        </Text>
      )}
    </Card>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    card: { marginBottom: theme.spacing.md },
    header: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.sm },
    headerText: { flex: 1 },
    amount: { marginTop: theme.spacing.sm },
    action: { marginTop: theme.spacing.md },
  });
