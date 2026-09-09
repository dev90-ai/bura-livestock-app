/**
 * Entry route.
 *
 * Decides where a launch lands, based on session status and role. Rendering a
 * `<Redirect>` rather than calling `router.replace` in an effect keeps this
 * declarative and avoids a frame of the wrong screen.
 *
 * This is navigation convenience only. It is NOT a security boundary -- the
 * server decides what each role may read and write, and a patched client that
 * forced its way into the farmer tabs would still be refused by RLS on every
 * request (brief 13).
 */

import { useRole, useSessionStatus } from '@/stores/session';
import { UserRole } from '@bura/core';
import { Redirect } from 'expo-router';

export default function Index() {
  const status = useSessionStatus();
  const role = useRole();

  if (status === 'hydrating') return null;

  if (status === 'signedOut') {
    return <Redirect href="/(auth)/welcome" />;
  }

  if (status === 'pendingVerification') {
    return <Redirect href="/(auth)/verify" />;
  }

  switch (role) {
    case UserRole.FARMER:
      return <Redirect href="/(farmer)" />;
    case UserRole.BUYER:
      return <Redirect href="/(buyer)" />;
    case UserRole.ADMIN:
      // Administrators work in the web console. The mobile view is read-only
      // and arrives in phase 14; until then, send them back to the welcome
      // screen rather than into a farmer shell they have no business in.
      return <Redirect href="/(auth)/welcome" />;
    default:
      return <Redirect href="/(auth)/welcome" />;
  }
}
