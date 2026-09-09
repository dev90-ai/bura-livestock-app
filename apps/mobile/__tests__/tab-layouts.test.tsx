/**
 * Tab layout structure.
 *
 * Regression guard for "Couldn't find any screens for the navigator".
 *
 * `Tabs` discovers its screens by walking its own children STATICALLY, looking
 * for a `TabList`, then walking that for `TabTrigger`s. It never renders the
 * tree to do this. So wrapping the triggers in a custom component — which is
 * the natural way to factor out a shared tab bar — makes them invisible and the
 * navigator ends up with zero screens.
 *
 * These tests replicate the router's own traversal against the real layout
 * modules, so the mistake cannot come back unnoticed. The layout components use
 * no hooks, so they can be invoked directly to get their element tree without
 * mounting a navigator.
 */

import AdminLayout from '../app/(admin)/_layout';
import BuyerLayout from '../app/(buyer)/_layout';
import FarmerLayout from '../app/(farmer)/_layout';
import { TabList, TabSlot, TabTrigger } from 'expo-router/ui';
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react';

interface TriggerProps {
  name?: string;
  href?: string;
}

/** The element children of a node, flattened the way React would. */
function childrenOf(node: ReactNode): ReactElement[] {
  return Children.toArray(node).filter((child): child is ReactElement =>
    isValidElement(child),
  );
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

const LAYOUTS = [
  { name: 'farmer', Layout: FarmerLayout, group: '(farmer)' },
  { name: 'buyer', Layout: BuyerLayout, group: '(buyer)' },
  { name: 'admin', Layout: AdminLayout, group: '(admin)' },
] as const;

describe.each(LAYOUTS)('$name tab layout', ({ Layout, group }) => {
  const root = Layout();

  it('places a TabList directly inside the navigator', () => {
    // The whole bug: a custom wrapper here hides everything below it.
    expect(findTabList(root)).not.toBeNull();
  });

  it('renders a TabSlot so screens have somewhere to appear', () => {
    const props = root.props as { children?: ReactNode };
    const hasSlot = childrenOf(props.children).some((child) => child.type === TabSlot);
    expect(hasSlot).toBe(true);
  });

  it('exposes five discoverable triggers', () => {
    const tabList = findTabList(root);
    expect(tabList).not.toBeNull();
    expect(triggersOf(tabList as ReactElement)).toHaveLength(5);
  });

  it('gives every trigger a name and an href, which the router requires', () => {
    const triggers = triggersOf(findTabList(root) as ReactElement);
    for (const trigger of triggers) {
      const props = trigger.props as TriggerProps;
      expect(typeof props.name).toBe('string');
      expect(props.name).not.toBe('');
      expect(typeof props.href).toBe('string');
      expect(props.href).not.toBe('');
    }
  });

  it('keeps trigger names unique', () => {
    // Duplicate names make the router throw at startup.
    const names = triggersOf(findTabList(root) as ReactElement).map(
      (trigger) => (trigger.props as TriggerProps).name,
    );
    expect(new Set(names).size).toBe(names.length);
  });

  it('points every trigger at its own group', () => {
    const hrefs = triggersOf(findTabList(root) as ReactElement).map(
      (trigger) => (trigger.props as TriggerProps).href,
    );
    for (const href of hrefs) {
      expect(href).toContain(group);
    }
    // Two triggers resolving to the same route is also a startup error.
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it('puts the scan action in the centre', () => {
    // Brief 16: scan is the signature interaction and sits centrally, which
    // means index 2 of five.
    const triggers = triggersOf(findTabList(root) as ReactElement);
    expect((triggers[2]?.props as TriggerProps).name).toBe('scan');
  });
});
