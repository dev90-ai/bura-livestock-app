/**
 * Trader shell — Home | Market | [Scan] | Purchases | Profile.
 *
 * Scan is the raised centre action: a trader stands beside the animal and
 * checks the tag against the record before any money moves.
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

          <TabTrigger name="purchases" href="/(trader)/purchases" asChild>
            <TabButton
              accent={A}
              icon="bag-handle-outline"
              iconActive="bag-handle"
              labelKey="nav.purchases"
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
