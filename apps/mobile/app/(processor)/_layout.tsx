/**
 * Meat processor shell — Home | Market | Receive | Processing | Purchases | Profile.
 *
 * No centre scan tab: for a processor the scan is the first step of an arrival,
 * so it lives inside Receive rather than standing on its own.
 */

import { TabBarSurface, TabButton } from '@/components/navigation/TabBar';
import { RoleAccent } from '@bura/core';
import { Tabs, TabList, TabSlot, TabTrigger } from 'expo-router/ui';

const A = RoleAccent.EARTH;

export default function ProcessorLayout() {
  return (
    <Tabs>
      <TabSlot />
      <TabList asChild>
        <TabBarSurface>
          <TabTrigger name="home" href="/(processor)" asChild>
            <TabButton accent={A} icon="home-outline" iconActive="home" labelKey="nav.home" />
          </TabTrigger>

          <TabTrigger name="market" href="/(processor)/market" asChild>
            <TabButton
              accent={A}
              icon="storefront-outline"
              iconActive="storefront"
              labelKey="nav.market"
            />
          </TabTrigger>

          <TabTrigger name="receive" href="/(processor)/receive" asChild>
            <TabButton
              accent={A}
              icon="enter-outline"
              iconActive="enter"
              labelKey="nav.receive"
            />
          </TabTrigger>

          <TabTrigger name="processing" href="/(processor)/processing" asChild>
            <TabButton
              accent={A}
              icon="construct-outline"
              iconActive="construct"
              labelKey="nav.processing"
            />
          </TabTrigger>

          <TabTrigger name="purchases" href="/(processor)/purchases" asChild>
            <TabButton
              accent={A}
              icon="bag-handle-outline"
              iconActive="bag-handle"
              labelKey="nav.purchases"
            />
          </TabTrigger>

          <TabTrigger name="profile" href="/(processor)/profile" asChild>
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
