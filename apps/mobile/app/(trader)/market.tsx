/**
 * Trader — the marketplace.
 *
 * The screen itself is shared with the processor, who buys on exactly the same
 * terms. See `MarketplaceScreen`.
 */

import { MarketplaceScreen } from '@/components/market/MarketplaceScreen';

export default function TraderMarket() {
  return (
    <MarketplaceScreen hint="Livestock offered by farmers. Tap an animal to see its record and make an offer." />
  );
}
