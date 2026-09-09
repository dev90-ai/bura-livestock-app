/**
 * Farmer shell — Home | Livestock | Marketplace | Sales | Profile.
 *
 * No centre scan button: a farmer scans rarely, and it is a quick action on the
 * home screen. Their day is spent in the herd list.
 *
 * TabList and its triggers must appear here literally — `Tabs` reads its
 * children statically to discover screens. See TabBar.tsx.
 */

import { TabBarSurface, TabButton } from '@/components/navigation/TabBar';
import { RoleAccent } from '@bura/core';
import { Tabs, TabList, TabSlot, TabTrigger } from 'expo-router/ui';

const A = RoleAccent.PRIMARY;

export default function FarmerLayout() {
  return (
    <Tabs>
      <TabSlot />
      <TabList asChild>
        <TabBarSurface>
          <TabTrigger name="home" href="/(farmer)" asChild>
            <TabButton accent={A} icon="home-outline" iconActive="home" labelKey="nav.home" />
          </TabTrigger>

          <TabTrigger name="livestock" href="/(farmer)/livestock" asChild>
            <TabButton
              accent={A}
              icon="albums-outline"
              iconActive="albums"
              labelKey="nav.livestock"
            />
          </TabTrigger>

          <TabTrigger name="marketplace" href="/(farmer)/marketplace" asChild>
            <TabButton
              accent={A}
              icon="storefront-outline"
              iconActive="storefront"
              labelKey="nav.marketplace"
            />
          </TabTrigger>

          <TabTrigger name="sales" href="/(farmer)/sales" asChild>
            <TabButton accent={A} icon="cash-outline" iconActive="cash" labelKey="nav.sales" />
          </TabTrigger>

          <TabTrigger name="profile" href="/(farmer)/profile" asChild>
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
