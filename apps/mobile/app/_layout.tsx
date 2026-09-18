/**
 * Root layout.
 *
 * Owns everything that must exist before any screen renders -- fonts, the
 * persisted query cache, the theme, the language -- and holds the splash screen
 * until all of it is ready, so the first frame is the real interface rather
 * than a flash of unstyled text.
 *
 * It also owns the navigation guard. Screens never call `router.replace` to
 * move between the auth flow and the app: they change session state, and the
 * guard reacts. That keeps "where am I allowed to be" in exactly one place.
 *
 * The guard is convenience, not security. The server decides what each role may
 * read and write; a patched client that forced its way into a shell would still
 * be refused by RLS on every request (brief 13).
 */

import { api } from '@/api/client';
import { AppProviders } from '@/providers/AppProviders';
import { restoreStoredLanguage } from '@/i18n';
import { useRealtimeSync } from '@/features/realtime/useRealtime';
import { homeRouteForRole, useSessionStore } from '@/stores/session';
import { useTheme } from '@/theme/ThemeProvider';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from '@expo-google-fonts/inter';
import { Sora_600SemiBold, Sora_700Bold } from '@expo-google-fonts/sora';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Sora_600SemiBold,
    Sora_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  const [bootstrapped, setBootstrapped] = useState(false);
  const setHydrated = useSessionStore((s) => s.setHydrated);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      await restoreStoredLanguage();

      // Restore a session from secure storage. A failure here means signed
      // out, which is an ordinary state rather than an error worth surfacing.
      let profile = null;
      try {
        const session = await api.auth.getCurrentSession();
        profile = session?.profile ?? null;
      } catch {
        profile = null;
      }

      if (!cancelled) {
        setHydrated(profile);
        setBootstrapped(true);
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [setHydrated]);

  // A missing font is not worth a blank app: log it and fall through to the
  // system font rather than trapping the user on the splash screen.
  const ready = bootstrapped && (fontsLoaded || fontError !== null);

  const onLayout = useCallback(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <AppProviders onLayout={onLayout}>
      <ThemedStatusBar />
      <NavigationGuard />
      <RealtimeBridge />
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
        {/* One entry per route group. A name here that has no matching
            directory raises "No route named X exists" at runtime, and a
            directory missing from this list is unreachable. */}
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(farmer)" />
        <Stack.Screen name="(trader)" />
        <Stack.Screen name="(vet)" />
        <Stack.Screen name="(processor)" />
        <Stack.Screen name="(admin)" />

        {/* Detail screens live OUTSIDE the role groups on purpose. The headless
            `Tabs` navigator only registers screens declared as TabTriggers, so
            a route nested inside a group but absent from its tab list is
            simply unreachable -- tapping through to it does nothing at all.
            Pushing from here also covers the tab bar, which is the behaviour
            a detail screen should have. */}
        <Stack.Screen name="animal/[code]" />
        <Stack.Screen name="register" />
        <Stack.Screen name="scan" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="batches" />
        <Stack.Screen name="payout-number" />
        <Stack.Screen name="help" />
        <Stack.Screen name="confirm-email" />
      </Stack>
    </AppProviders>
  );
}

/**
 * Holds the one live connection for the whole app.
 *
 * Renders nothing. It lives here rather than in each screen so that a change
 * arriving while the user is on any screen updates every cached list at once —
 * a vet looking at their queue sees a farmer's registration appear without
 * touching anything.
 */
function RealtimeBridge() {
  useRealtimeSync();
  return null;
}

/**
 * Keeps the current route consistent with session state.
 *
 * Renders nothing. It reacts to `status` changing, which is what makes signing
 * in from any screen navigate without that screen knowing where to go.
 */
function NavigationGuard() {
  const router = useRouter();
  const segments = useSegments();
  const status = useSessionStore((s) => s.status);
  const role = useSessionStore((s) => s.profile?.role ?? null);

  useEffect(() => {
    if (status === 'hydrating') return;

    const group = segments[0];
    const inAuthFlow = group === '(auth)';
    // The entry route redirects on its own; interfering would race it.
    const atEntry = group === undefined;

    if (status === 'signedIn' && (inAuthFlow || atEntry)) {
      router.replace(homeRouteForRole(role));
      return;
    }

    if (status === 'signedOut' && !inAuthFlow && !atEntry) {
      router.replace('/(auth)/welcome');
      return;
    }

    if (status === 'pendingVerification' && !inAuthFlow) {
      router.replace('/(auth)/welcome');
    }
  }, [status, role, segments, router]);

  return null;
}

/** Status bar style follows the theme rather than being fixed per screen. */
function ThemedStatusBar() {
  const theme = useTheme();
  return <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />;
}
