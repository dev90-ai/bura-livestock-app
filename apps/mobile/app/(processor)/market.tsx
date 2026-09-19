/**
 * Processor — the marketplace.
 *
 * Trader stock only. Farm listings are between farmers and the traders who
 * buy from them: a trader who buys at 50,000 and sells on at 80,000 cannot hold
 * that margin if the abattoir has been watching the same animal sit on the
 * market at 60,000 — and that margin is the reason the role exists.
 *
 * The screen does not filter this. The read policy does, because a filter in
 * the client would imply the client is what protects it.
 */

import { MarketplaceScreen } from '@/components/market/MarketplaceScreen';

export default function ProcessorMarket() {
  return (
    <MarketplaceScreen hint="Stock offered by traders. Tap an animal to see its record and make an offer." />
  );
}
