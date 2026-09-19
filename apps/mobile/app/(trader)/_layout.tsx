/**
 * Trader shell — Home | Market | [Scan] | Stock | Purchases | Profile.
 *
 * Scan is the raised centre action: a trader stands beside the animal and
 * checks the tag against the record before any money moves.
 *
 * Stock is what a trader is holding and can sell on. It is a tab of its own
 * rather than a section of Trading because the two answer different
 * questions — "what did I buy" against "what can I sell" — and folding them
 * together is what left the trader with no way to put livestock back on the
 * market at all.
 *
 * Trading, not Purchases, because a trader is a buyer on one hop and a
 * seller on the next. Under the old name the tab held only the buying, and
 * a trader who had agreed a sale to an abattoir had nowhere to finish it.
 */

import { ScanButton, TabBarSurface, TabButton } from '@/components/navigation/TabBar';
import { RoleAccent } from '@bura/core';
import { Tabs, TabList, TabSlot, TabTrigger } from 'expo-router/ui';

const A = RoleAccent.ACCENT;

export default function TraderLayout() {
  return (
    <Tabs>
      <TabSlot />
      <TabList asChild>
        <TabBarSurface>
          <TabTrigger name="home" href="/(trader)" asChild>
            <TabButton accent={A} icon="home-outline" iconActive="home" labelKey="nav.home" />
          </TabTrigger>

          <TabTrigger name="market" href="/(trader)/market" asChild>
            <TabButton
              accent={A}
              icon="storefront-outline"
              iconActive="storefront"
              labelKey="nav.market"
            />
          </TabTrigger>

          <TabTrigger name="scan" href="/(trader)/scan" asChild>
            <ScanButton accent={A} />
          </TabTrigger>

          <TabTrigger name="stock" href="/(trader)/stock" asChild>
            <TabButton
              accent={A}
              icon="cube-outline"
              iconActive="cube"
              labelKey="nav.myStock"
            />
          </TabTrigger>

          <TabTrigger name="purchases" href="/(trader)/purchases" asChild>
            <TabButton
              accent={A}
              icon="swap-horizontal-outline"
              iconActive="swap-horizontal"
              labelKey="nav.trading"
            />
          </TabTrigger>

          <TabTrigger name="profile" href="/(trader)/profile" asChild>
            <TabButton
              accent={A}
              icon="person-outline"
              iconActive="person"
              labelKey="nav.profile"
            />
          </TabTrigger>
        </TabBarSurface>
      </TabList>
    </Tabs>
  );
}
