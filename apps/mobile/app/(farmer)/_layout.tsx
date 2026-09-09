/**
 * Farmer tab shell.
 *
 * Home, My livestock, [Scan], Market, Profile -- scan raised in the centre.
 *
 * The TabList and its triggers must appear here literally. `Tabs` reads its
 * children statically to discover screens, so wrapping them in a component
 * would leave the navigator with nothing to render. See TabBar.tsx.
 */

import { ScanButton, TabBarSurface, TabButton } from '@/components/navigation/TabBar';
import { Tabs, TabList, TabSlot, TabTrigger } from 'expo-router/ui';

export default function FarmerLayout() {
  return (
    <Tabs>
      <TabSlot />
      <TabList asChild>
        <TabBarSurface>
          <TabTrigger name="home" href="/(farmer)" asChild>
            <TabButton icon="home-outline" iconActive="home" labelKey="nav.home" />
          </TabTrigger>

          <TabTrigger name="livestock" href="/(farmer)/livestock" asChild>
            <TabButton icon="albums-outline" iconActive="albums" labelKey="nav.livestock" />
          </TabTrigger>

          <TabTrigger name="scan" href="/(farmer)/scan" asChild>
            <ScanButton />
          </TabTrigger>

          <TabTrigger name="marketplace" href="/(farmer)/marketplace" asChild>
            <TabButton
              icon="storefront-outline"
              iconActive="storefront"
              labelKey="nav.marketplace"
            />
          </TabTrigger>

          <TabTrigger name="profile" href="/(farmer)/profile" asChild>
            <TabButton icon="person-outline" iconActive="person" labelKey="nav.profile" />
          </TabTrigger>
        </TabBarSurface>
      </TabList>
    </Tabs>
  );
}
