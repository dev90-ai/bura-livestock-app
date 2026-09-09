/**
 * Root layout.
 *
 * Owns everything that must exist before any screen renders: fonts, the
 * persisted query cache, the theme, and the language preference. The splash
 * screen is held until all of it is ready, so the first frame a user sees is
 * the real interface rather than a flash of unstyled text.
 */

import { AppProviders } from '@/providers/AppProviders';
import { restoreStoredLanguage } from '@/i18n';
import { useSessionStore } from '@/stores/session';
import { useTheme } from '@/theme/ThemeProvider';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from '@expo-google-fonts/inter';
import { Sora_600SemiBold, Sora_700Bold } from '@expo-google-fonts/sora';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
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

      // PHASE 1: no persisted credentials to read yet. Phase 2 replaces this
      // with a real read from expo-secure-store followed by a token refresh.
      if (!cancelled) {
        setHydrated(null);
        setBootstrapped(true);
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [setHydrated]);

  // A missing font is not worth a blank app -- log it and fall through to the
  // system font rather than trapping the user on the splash screen forever.
  const ready = bootstrapped && (fontsLoaded || fontError !== null);

  const onLayout = useCallback(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <AppProviders onLayout={onLayout}>
      <ThemedStatusBar />
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(farmer)" />
        <Stack.Screen name="(buyer)" />
      </Stack>
    </AppProviders>
  );
}

/** Status bar style follows the theme rather than being fixed per screen. */
function ThemedStatusBar() {
  const theme = useTheme();
  return <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />;
}
