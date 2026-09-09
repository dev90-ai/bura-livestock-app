/**
 * Farmer tab shell.
 *
 * Home, My livestock, [Scan], Market, Profile -- with scan raised in the
 * centre (brief 16).
 */

import { TabBar, type TabItem } from '@/components/navigation/TabBar';
import { Tabs, TabSlot } from 'expo-router/ui';

const FARMER_TABS: readonly TabItem[] = [
  {
    name: 'index',
    href: '/(farmer)',
    icon: 'home-outline',
    iconActive: 'home',
    labelKey: 'nav.home',
  },
  {
    name: 'livestock',
    href: '/(farmer)/livestock',
    icon: 'albums-outline',
    iconActive: 'albums',
    labelKey: 'nav.livestock',
  },
  {
    name: 'marketplace',
    href: '/(farmer)/marketplace',
    icon: 'storefront-outline',
    iconActive: 'storefront',
    labelKey: 'nav.marketplace',
  },
  {
    name: 'profile',
    href: '/(farmer)/profile',
    icon: 'person-outline',
    iconActive: 'person',
    labelKey: 'nav.profile',
  },
];

export default function FarmerLayout() {
  return (
    <Tabs>
      <TabSlot />
      <TabBar items={FARMER_TABS} scanHref="/(farmer)/scan" />
    </Tabs>
  );
}
