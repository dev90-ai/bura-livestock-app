/**
 * Administrator tab shell — the read-only mobile view.
 *
 * The full console is the Next.js web app (phase 14). This exists so a county
 * officer can check figures, review queues and verify a tag in the field
 * without a laptop, which is the realistic situation in Tana River.
 *
 * Scan sits in the centre here too: an administrator scanning a tag sees
 * everything, including audit data, which is the whole point of having them in
 * the field.
 */

import { ScanButton, TabBarSurface, TabButton } from '@/components/navigation/TabBar';
import { Tabs, TabList, TabSlot, TabTrigger } from 'expo-router/ui';

export default function AdminLayout() {
  return (
    <Tabs>
      <TabSlot />
      <TabList asChild>
        <TabBarSurface>
          <TabTrigger name="overview" href="/(admin)" asChild>
            <TabButton
              icon="stats-chart-outline"
              iconActive="stats-chart"
              labelKey="nav.overview"
            />
          </TabTrigger>

          <TabTrigger name="reviews" href="/(admin)/reviews" asChild>
            <TabButton
              icon="shield-checkmark-outline"
              iconActive="shield-checkmark"
              labelKey="nav.reviews"
            />
          </TabTrigger>

          <TabTrigger name="scan" href="/(admin)/scan" asChild>
            <ScanButton />
          </TabTrigger>

          <TabTrigger name="registry" href="/(admin)/registry" asChild>
            <TabButton icon="server-outline" iconActive="server" labelKey="nav.registry" />
          </TabTrigger>

          <TabTrigger name="profile" href="/(admin)/profile" asChild>
            <TabButton icon="person-outline" iconActive="person" labelKey="nav.profile" />
          </TabTrigger>
        </TabBarSurface>
      </TabList>
    </Tabs>
  );
}
