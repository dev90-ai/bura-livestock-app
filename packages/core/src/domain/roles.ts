/**
 * Role identity and navigation.
 *
 * One declaration of what each role is called, what it does, which colour it
 * carries and which tabs it gets. The sign-up cards, the five tab shells and
 * the admin console all read from here, so a role can never be described one
 * way on one screen and another way elsewhere.
 *
 * Colour is a *token name*, not a hex value -- resolved against the active
 * theme at render time so dark mode works without a second table.
 */

import { UserRole } from './enums';

/** Which accent a role's chrome uses. Resolved against `ColorTokens`. */
export const RoleAccent = {
  /** Acacia green -- the farmer, the source of record. */
  PRIMARY: 'PRIMARY',
  /** Tana ochre -- commerce. */
  ACCENT: 'ACCENT',
  /** Info blue -- clinical and regulatory. */
  INFO: 'INFO',
  /** Hide brown -- the processing stage. */
  EARTH: 'EARTH',
  /** Deep green -- county oversight. */
  DEEP: 'DEEP',
} as const;
export type RoleAccent = (typeof RoleAccent)[keyof typeof RoleAccent];

export interface TabSpec {
  /** Unique trigger name within the navigator. */
  readonly name: string;
  /** Route segment under the role's group. Empty string is the group index. */
  readonly segment: string;
  /** Ionicons glyph, inactive and active. */
  readonly icon: string;
  readonly iconActive: string;
  readonly labelKey: string;
  /** Rendered as the raised centre action rather than an ordinary tab. */
  readonly isCentre?: boolean;
}

export interface RoleSpec {
  readonly role: UserRole;
  /** Route group, e.g. `(farmer)`. */
  readonly group: string;
  readonly accent: RoleAccent;
  readonly icon: string;
  readonly titleKey: string;
  readonly blurbKey: string;
  /** Shown on the sign-up card so the choice is informed. */
  readonly capabilityKeys: readonly string[];
  readonly tabs: readonly TabSpec[];
}

/**
 * Farmer -- Home | Livestock | Marketplace | Sales | Profile.
 *
 * No centre scan button: a farmer scans rarely, and it is reachable as a home
 * quick action. Their day is spent in the herd list.
 */
const FARMER: RoleSpec = {
  role: UserRole.FARMER,
  group: '(farmer)',
  accent: RoleAccent.PRIMARY,
  icon: 'leaf',
  titleKey: 'role.farmer.title',
  blurbKey: 'role.farmer.blurb',
  capabilityKeys: [
    'role.farmer.cap1',
    'role.farmer.cap2',
    'role.farmer.cap3',
    'role.farmer.cap4',
  ],
  tabs: [
    {
      name: 'home',
      segment: '',
      icon: 'home-outline',
      iconActive: 'home',
      labelKey: 'nav.home',
    },
    {
      name: 'livestock',
      segment: 'livestock',
      icon: 'albums-outline',
      iconActive: 'albums',
      labelKey: 'nav.livestock',
    },
    {
      name: 'marketplace',
      segment: 'marketplace',
      icon: 'storefront-outline',
      iconActive: 'storefront',
      labelKey: 'nav.marketplace',
    },
    {
      name: 'sales',
      segment: 'sales',
      icon: 'cash-outline',
      iconActive: 'cash',
      labelKey: 'nav.sales',
    },
    {
      name: 'profile',
      segment: 'profile',
      icon: 'person-outline',
      iconActive: 'person',
      labelKey: 'nav.profile',
    },
  ],
};

/**
 * Trader -- Home | Market | [Scan] | Stock | Purchases | Profile.
 *
 * Scan is central: a trader stands beside the animal and checks the tag against
 * the record before any money moves. That is the moment the platform exists for.
 */
const TRADER: RoleSpec = {
  role: UserRole.TRADER,
  group: '(trader)',
  accent: RoleAccent.ACCENT,
  icon: 'briefcase',
  titleKey: 'role.trader.title',
  blurbKey: 'role.trader.blurb',
  capabilityKeys: [
    'role.trader.cap1',
    'role.trader.cap2',
    'role.trader.cap3',
    'role.trader.cap4',
  ],
  tabs: [
    {
      name: 'home',
      segment: '',
      icon: 'home-outline',
      iconActive: 'home',
      labelKey: 'nav.home',
    },
    {
      name: 'market',
      segment: 'market',
      icon: 'storefront-outline',
      iconActive: 'storefront',
      labelKey: 'nav.market',
    },
    {
      name: 'scan',
      segment: 'scan',
      icon: 'qr-code',
      iconActive: 'qr-code',
      labelKey: 'nav.scan',
      isCentre: true,
    },
    // What the trader is holding and can sell on. Separate from purchases
    // because the two answer different questions -- "what did I buy" against
    // "what can I sell" -- and having only the first left a trader unable to
    // put livestock back on the market at all.
    {
      name: 'stock',
      segment: 'stock',
      icon: 'cube-outline',
      iconActive: 'cube',
      labelKey: 'nav.myStock',
    },
    {
      name: 'purchases',
      segment: 'purchases',
      icon: 'bag-handle-outline',
      iconActive: 'bag-handle',
      labelKey: 'nav.purchases',
    },
    {
      name: 'profile',
      segment: 'profile',
      icon: 'person-outline',
      iconActive: 'person',
      labelKey: 'nav.profile',
    },
  ],
};

/** Veterinary officer -- Home | Inspections | [Scan] | Animals | Profile. */
const VET_OFFICER: RoleSpec = {
  role: UserRole.VET_OFFICER,
  group: '(vet)',
  accent: RoleAccent.INFO,
  icon: 'medkit',
  titleKey: 'role.vet.title',
  blurbKey: 'role.vet.blurb',
  capabilityKeys: ['role.vet.cap1', 'role.vet.cap2', 'role.vet.cap3', 'role.vet.cap4'],
  tabs: [
    {
      name: 'home',
      segment: '',
      icon: 'home-outline',
      iconActive: 'home',
      labelKey: 'nav.home',
    },
    {
      name: 'inspections',
      segment: 'inspections',
      icon: 'clipboard-outline',
      iconActive: 'clipboard',
      labelKey: 'nav.inspections',
    },
    {
      name: 'scan',
      segment: 'scan',
      icon: 'qr-code',
      iconActive: 'qr-code',
      labelKey: 'nav.scan',
      isCentre: true,
    },
    {
      name: 'animals',
      segment: 'animals',
      icon: 'albums-outline',
      iconActive: 'albums',
      labelKey: 'nav.animals',
    },
    {
      name: 'profile',
      segment: 'profile',
      icon: 'person-outline',
      iconActive: 'person',
      labelKey: 'nav.profile',
    },
  ],
};

/**
 * Processor -- Home | Market | Receive | Processing | Purchases | Profile.
 *
 * Batches is reached from the dashboard rather than the tab bar. Six tabs is
 * the ceiling, and a processor trades far more often than they review a list
 * of finished meat.
 *
 * Scanning happens inside Receive rather than as a separate tab, because for a
 * processor the scan is the first step of an arrival, not a standalone action.
 */
const PROCESSOR: RoleSpec = {
  role: UserRole.PROCESSOR,
  group: '(processor)',
  accent: RoleAccent.EARTH,
  icon: 'business',
  titleKey: 'role.processor.title',
  blurbKey: 'role.processor.blurb',
  capabilityKeys: [
    'role.processor.cap1',
    'role.processor.cap2',
    'role.processor.cap3',
    'role.processor.cap4',
  ],
  tabs: [
    {
      name: 'home',
      segment: '',
      icon: 'home-outline',
      iconActive: 'home',
      labelKey: 'nav.home',
    },
    // A processor buys on the same terms as a trader, and the database has
    // always allowed it. Without this tab they were told they could buy direct
    // from a farmer and had nowhere in the app to do it.
    {
      name: 'market',
      segment: 'market',
      icon: 'storefront-outline',
      iconActive: 'storefront',
      labelKey: 'nav.market',
    },
    {
      name: 'receive',
      segment: 'receive',
      icon: 'enter-outline',
      iconActive: 'enter',
      labelKey: 'nav.receive',
    },
    {
      name: 'processing',
      segment: 'processing',
      icon: 'construct-outline',
      iconActive: 'construct',
      labelKey: 'nav.processing',
    },
    {
      name: 'purchases',
      segment: 'purchases',
      icon: 'bag-handle-outline',
      iconActive: 'bag-handle',
      labelKey: 'nav.purchases',
    },
    {
      name: 'profile',
      segment: 'profile',
      icon: 'person-outline',
      iconActive: 'person',
      labelKey: 'nav.profile',
    },
  ],
};

/** Administrator -- Dashboard | Users | Livestock | Activity | More. */
const ADMIN: RoleSpec = {
  role: UserRole.ADMIN,
  group: '(admin)',
  accent: RoleAccent.DEEP,
  icon: 'shield-checkmark',
  titleKey: 'role.admin.title',
  blurbKey: 'role.admin.blurb',
  capabilityKeys: [],
  tabs: [
    {
      name: 'dashboard',
      segment: '',
      icon: 'grid-outline',
      iconActive: 'grid',
      labelKey: 'nav.dashboard',
    },
    {
      name: 'users',
      segment: 'users',
      icon: 'people-outline',
      iconActive: 'people',
      labelKey: 'nav.users',
    },
    {
      name: 'livestock',
      segment: 'livestock',
      icon: 'albums-outline',
      iconActive: 'albums',
      labelKey: 'nav.livestock',
    },
    {
      name: 'activity',
      segment: 'activity',
      icon: 'pulse-outline',
      iconActive: 'pulse',
      labelKey: 'nav.activity',
    },
    {
      name: 'more',
      segment: 'more',
      icon: 'ellipsis-horizontal-outline',
      iconActive: 'ellipsis-horizontal',
      labelKey: 'nav.more',
    },
  ],
};

export const ROLE_SPECS: Readonly<Record<UserRole, RoleSpec>> = {
  FARMER,
  TRADER,
  VET_OFFICER,
  PROCESSOR,
  ADMIN,
};

/** Sign-up cards, in the order they are offered. Administrator is absent. */
export const SIGN_UP_ROLE_SPECS: readonly RoleSpec[] = [
  FARMER,
  TRADER,
  VET_OFFICER,
  PROCESSOR,
];

export function roleSpec(role: UserRole): RoleSpec {
  return ROLE_SPECS[role];
}

/** The route a signed-in user lands on, e.g. `/(farmer)`. */
export function homeRouteFor(role: UserRole): string {
  return `/${ROLE_SPECS[role].group}`;
}
