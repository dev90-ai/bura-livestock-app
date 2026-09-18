/**
 * Processor — the marketplace.
 *
 * A processor buys livestock on the same terms as a trader, and the database
 * has always allowed it. Until now there was no screen, so a processor could
 * be told they could buy direct from a farmer and find nowhere to do it.
 *
 * Buying direct matters here: it is the shortest path from a farm to an
 * abattoir, and every hop it removes is a hop that cannot lose the animal's
 * provenance.
 */

import { MarketplaceScreen } from '@/components/market/MarketplaceScreen';

export default function ProcessorMarket() {
  return (
    <MarketplaceScreen hint="Buy direct from a farmer, or from a trader. Tap an animal to make an offer." />
  );
}
