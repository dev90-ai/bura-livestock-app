/**
 * Veterinary officer shell — Home | Inspections | [Scan] | Animals | Profile.
 *
 * Scan is central here too: an inspection begins by scanning the ear tag, which
 * is what binds the clinical record to the right animal.
 */

import { ScanButton, TabBarSurface, TabButton } from '@/components/navigation/TabBar';
import { RoleAccent } from '@bura/core';
import { Tabs, TabList, TabSlot, TabTrigger } from 'expo-router/ui';

const A = RoleAccent.INFO;

export default function VetLayout() {
  return (
    <Tabs>
      <TabSlot />
      <TabList asChild>
        <TabBarSurface>
          <TabTrigger name="home" href="/(vet)" asChild>
            <TabButton accent={A} icon="home-outline" iconActive="home" labelKey="nav.home" />
          </TabTrigger>

          <TabTrigger name="inspections" href="/(vet)/inspections" asChild>
            <TabButton
              accent={A}
              icon="clipboard-outline"
              iconActive="clipboard"
              labelKey="nav.inspections"
            />
          </TabTrigger>

          <TabTrigger name="scan" href="/(vet)/scan" asChild>
            <ScanButton accent={A} />
          </TabTrigger>

          <TabTrigger name="animals" href="/(vet)/animals" asChild>
            <TabButton
              accent={A}
              icon="albums-outline"
              iconActive="albums"
              labelKey="nav.animals"
            />
          </TabTrigger>

          <TabTrigger name="profile" href="/(vet)/profile" asChild>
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
