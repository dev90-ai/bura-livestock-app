/**
 * Trader / processor tab shell.
 *
 * Home, Market, [Scan], My stock, Profile. Same layout language as the farmer
 * shell so the product feels like one app, with the market promoted to second
 * position because buying is this role's primary activity.
 */

import { TabBar, type TabItem } from '@/components/navigation/TabBar';
import { Tabs, TabSlot } from 'expo-router/ui';

const BUYER_TABS: readonly TabItem[] = [
  {
    name: 'index',
    href: '/(buyer)',
    icon: 'home-outline',
    iconActive: 'home',
    labelKey: 'nav.home',
  },
  {
    name: 'marketplace',
    href: '/(buyer)/marketplace',
    icon: 'storefront-outline',
    iconActive: 'storefront',
    labelKey: 'nav.marketplace',
  },
  {
    name: 'stock',
    href: '/(buyer)/stock',
    icon: 'cube-outline',
    iconActive: 'cube',
    labelKey: 'nav.myStock',
  },
  {
    name: 'profile',
    href: '/(buyer)/profile',
    icon: 'person-outline',
    iconActive: 'person',
    labelKey: 'nav.profile',
  },
];

export default function BuyerLayout() {
  return (
    <Tabs>
      <TabSlot />
      <TabBar items={BUYER_TABS} scanHref="/(buyer)/scan" />
    </Tabs>
  );
}
