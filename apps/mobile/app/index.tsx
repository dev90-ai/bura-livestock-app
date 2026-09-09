/**
 * Entry route.
 *
 * Decides where a launch lands. Rendering a `<Redirect>` rather than calling
 * `router.replace` in an effect keeps it declarative and avoids a frame of the
 * wrong screen.
 *
 * Navigation convenience only — NOT a security boundary. The server decides
 * what each role may read and write, and a patched client that forced its way
 * into another role's shell would still be refused by RLS on every request.
 */

import { homeRouteForRole, useRole, useSessionStatus } from '@/stores/session';
import { Redirect } from 'expo-router';

export default function Index() {
  const status = useSessionStatus();
  const role = useRole();

  if (status === 'hydrating') return null;

  if (status === 'pendingVerification') {
    return <Redirect href="/(auth)/verify" />;
  }

  if (status !== 'signedIn' || role === null) {
    return <Redirect href="/(auth)/welcome" />;
  }

  return <Redirect href={homeRouteForRole(role)} />;
}
