/**
 * Trader / processor tab shell.
 *
 * Home, Market, [Scan], My stock, Profile. Same layout language as the farmer
 * shell so the product feels like one app, with the market promoted to second
 * position because buying is this role's primary activity.
 */

import { ScanButton, TabBarSurface, TabButton } from '@/components/navigation/TabBar';
import { Tabs, TabList, TabSlot, TabTrigger } from 'expo-router/ui';

export default function BuyerLayout() {
  return (
    <Tabs>
      <TabSlot />
      <TabList asChild>
        <TabBarSurface>
          <TabTrigger name="home" href="/(buyer)" asChild>
            <TabButton icon="home-outline" iconActive="home" labelKey="nav.home" />
          </TabTrigger>

          <TabTrigger name="marketplace" href="/(buyer)/marketplace" asChild>
            <TabButton
              icon="storefront-outline"
              iconActive="storefront"
              labelKey="nav.marketplace"
            />
          </TabTrigger>

          <TabTrigger name="scan" href="/(buyer)/scan" asChild>
            <ScanButton />
          </TabTrigger>

          <TabTrigger name="stock" href="/(buyer)/stock" asChild>
            <TabButton icon="cube-outline" iconActive="cube" labelKey="nav.myStock" />
          </TabTrigger>

          <TabTrigger name="profile" href="/(buyer)/profile" asChild>
            <TabButton icon="person-outline" iconActive="person" labelKey="nav.profile" />
          </TabTrigger>
        </TabBarSurface>
      </TabList>
    </Tabs>
  );
}
