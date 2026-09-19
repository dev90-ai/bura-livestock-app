/**
 * Trader — both sides of the trade.
 *
 * Shared with the processor, who buys on exactly the same terms but does
 * not sell: the chain ends at the abattoir. A trader does, so this passes
 * `selling`, which adds the offers processing facilities have made on their
 * stock and the sales waiting to be finished. See `TradingScreen`.
 */

import { TradingScreen } from '@/components/trading/TradingScreen';

export default function TraderPurchases() {
  return <TradingScreen marketRoute="/(trader)/market" selling />;
}
