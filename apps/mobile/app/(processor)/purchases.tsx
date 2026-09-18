/**
 * Processor — offers and purchases.
 *
 * A processor negotiates and pays exactly as a trader does, and until now had
 * no screen for either. They could make an offer from an animal record and
 * then had nowhere to see it, nowhere to answer a counter, and nowhere to pay
 * once it was accepted — so a processor could open a negotiation and never
 * finish one.
 *
 * This takes the tab Batches used to hold. Batches is now reached from the
 * dashboard instead: six tabs was already the ceiling, and a processor needs
 * to trade far more often than they need to look at a list of finished meat.
 */

import { TradingScreen } from '@/components/trading/TradingScreen';

export default function ProcessorPurchases() {
  return <TradingScreen marketRoute="/(processor)/market" />;
}
