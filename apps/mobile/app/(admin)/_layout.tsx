/**
 * Administrator shell — Dashboard | Users | Livestock | Activity | More.
 *
 * The full console is the web app (phase 14). This exists so a county officer
 * can check figures, review queues and trace an animal in the field without a
 * laptop, which is the realistic situation in Tana River.
 */

import { TabBarSurface, TabButton } from '@/components/navigation/TabBar';
import { RoleAccent } from '@bura/core';
import { Tabs, TabList, TabSlot, TabTrigger } from 'expo-router/ui';

const A = RoleAccent.DEEP;

export default function AdminLayout() {
  return (
    <Tabs>
      <TabSlot />
      <TabList asChild>
        <TabBarSurface>
          <TabTrigger name="dashboard" href="/(admin)" asChild>
            <TabButton
              accent={A}
              icon="grid-outline"
              iconActive="grid"
              labelKey="nav.dashboard"
            />
          </TabTrigger>

          <TabTrigger name="users" href="/(admin)/users" asChild>
            <TabButton
              accent={A}
              icon="people-outline"
              iconActive="people"
              labelKey="nav.users"
            />
          </TabTrigger>

          <TabTrigger name="livestock" href="/(admin)/livestock" asChild>
            <TabButton
              accent={A}
              icon="albums-outline"
              iconActive="albums"
              labelKey="nav.livestockAll"
            />
          </TabTrigger>

          <TabTrigger name="activity" href="/(admin)/activity" asChild>
            <TabButton
              accent={A}
              icon="pulse-outline"
              iconActive="pulse"
              labelKey="nav.activity"
            />
          </TabTrigger>

          <TabTrigger name="more" href="/(admin)/more" asChild>
            <TabButton
              accent={A}
              icon="ellipsis-horizontal-outline"
              iconActive="ellipsis-horizontal"
              labelKey="nav.more"
            />
          </TabTrigger>
        </TabBarSurface>
      </TabList>
    </Tabs>
  );
}
