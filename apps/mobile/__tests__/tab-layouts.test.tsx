/**
 * Tab layout structure.
 *
 * Regression guard for "Couldn't find any screens for the navigator".
 *
 * `Tabs` discovers its screens by walking its own children STATICALLY, looking
 * for a `TabList`, then walking that for `TabTrigger`s. It never renders the
 * tree to do this, so wrapping the triggers in a custom component — the natural
 * way to factor out a shared tab bar — makes them invisible and the navigator
 * ends up with zero screens.
 *
 * These tests replicate the router's own traversal against the real layout
 * modules. The layouts use no hooks, so they can be invoked directly for their
 * element tree without mounting a navigator.
 */

import AdminLayout from '../app/(admin)/_layout';
import FarmerLayout from '../app/(farmer)/_layout';
import ProcessorLayout from '../app/(processor)/_layout';
import TraderLayout from '../app/(trader)/_layout';
import VetLayout from '../app/(vet)/_layout';
import { TabList, TabSlot, TabTrigger } from 'expo-router/ui';
import { UserRole, roleSpec } from '@bura/core';
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react';

interface TriggerProps {
  name?: string;
  href?: string;
}

function childrenOf(node: ReactNode): ReactElement[] {
  return Children.toArray(node).filter((child): child is ReactElement => isValidElement(child));
}

/** Mirrors the router: find the TabList among the navigator's own children. */
function findTabList(root: ReactElement): ReactElement | null {
  const props = root.props as { children?: ReactNode };
  return childrenOf(props.children).find((child) => child.type === TabList) ?? null;
}

/**
 * Mirrors `TabList asChild`, which unwraps exactly ONE layer: it reads
 * `children.props.children` off its single child element.
 */
function triggersOf(tabList: ReactElement): ReactElement[] {
  const props = tabList.props as { asChild?: boolean; children?: ReactNode };
  let children = props.children;

  if (props.asChild === true && isValidElement(children)) {
    const inner = children.props as { children?: ReactNode };
    children = inner.children;
  }

  return childrenOf(children).filter((child) => child.type === TabTrigger);
}

/** Every role shell, with the tab order its spec calls for. */
/**
 * The tab names a role is meant to have, taken from the role spec itself.
 *
 * This used to be a hardcoded list beside each layout, which meant the test
 * claiming to check "its role spec" was really checking a second copy of it —
 * and adding a tab to the spec and the shell still failed here until somebody
 * remembered to edit a third place.
 */
const tabsOf = (role: UserRole): readonly string[] =>
  roleSpec(role).tabs.map((tab) => tab.name);

/** Whether the spec asks for a raised centre action. */
const hasCentre = (role: UserRole): boolean =>
  roleSpec(role).tabs.some((tab) => tab.isCentre === true);

const LAYOUTS = [
  {
    name: 'farmer',
    Layout: FarmerLayout,
    group: '(farmer)',
    expected: tabsOf(UserRole.FARMER),
    centreScan: hasCentre(UserRole.FARMER),
  },
  {
    name: 'trader',
    Layout: TraderLayout,
    group: '(trader)',
    expected: tabsOf(UserRole.TRADER),
    centreScan: hasCentre(UserRole.TRADER),
  },
  {
    name: 'vet',
    Layout: VetLayout,
    group: '(vet)',
    expected: tabsOf(UserRole.VET_OFFICER),
    centreScan: hasCentre(UserRole.VET_OFFICER),
  },
  {
    name: 'processor',
    Layout: ProcessorLayout,
    group: '(processor)',
    expected: tabsOf(UserRole.PROCESSOR),
    centreScan: hasCentre(UserRole.PROCESSOR),
  },
  {
    name: 'admin',
    Layout: AdminLayout,
    group: '(admin)',
    expected: tabsOf(UserRole.ADMIN),
    centreScan: hasCentre(UserRole.ADMIN),
  },
] as const;

describe.each(LAYOUTS)('$name tab layout', ({ Layout, group, expected, centreScan }) => {
  const root = Layout();

  it('places a TabList directly inside the navigator', () => {
    // The whole bug: a custom wrapper here hides everything below it.
    expect(findTabList(root)).not.toBeNull();
  });

  it('renders a TabSlot so screens have somewhere to appear', () => {
    const props = root.props as { children?: ReactNode };
    expect(childrenOf(props.children).some((child) => child.type === TabSlot)).toBe(true);
  });

  it('exposes exactly the tabs its role spec calls for, in order', () => {
    const names = triggersOf(findTabList(root) as ReactElement).map(
      (trigger) => (trigger.props as TriggerProps).name,
    );
    expect(names).toEqual([...expected]);
  });

  it('gives every trigger a name and an href, which the router requires', () => {
    for (const trigger of triggersOf(findTabList(root) as ReactElement)) {
      const props = trigger.props as TriggerProps;
      expect(props.name).toBeTruthy();
      expect(props.href).toBeTruthy();
    }
  });

  it('points every trigger at its own group, with no duplicates', () => {
    const hrefs = triggersOf(findTabList(root) as ReactElement).map(
      (trigger) => (trigger.props as TriggerProps).href,
    );
    for (const href of hrefs) {
      expect(href).toContain(group);
    }
    // Duplicate names or routes are startup errors in the router.
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it('places the raised scan action centrally, and only where the spec wants it', () => {
    const names = triggersOf(findTabList(root) as ReactElement).map(
      (trigger) => (trigger.props as TriggerProps).name,
    );
    // Trader and vet scan constantly, so scan is the centre button. A farmer
    // scans rarely and reaches it from home; a processor scans inside Receive.
    expect(names[2] === 'scan').toBe(centreScan);
  });
});

describe('role coverage', () => {
  it('gives all five roles a shell', () => {
    expect(LAYOUTS).toHaveLength(5);
  });
});
