/**
 * Trader — offers and purchases.
 *
 * Shared with the processor, who buys on exactly the same terms. See
 * `TradingScreen`.
 */

import { TradingScreen } from '@/components/trading/TradingScreen';

export default function TraderPurchases() {
  return <TradingScreen marketRoute="/(trader)/market" />;
}
