/**
 * Provider stack.
 *
 * Order matters. Gesture handler must wrap everything that can be gestured;
 * safe-area insets must be available to the theme-aware screens inside it; and
 * the query client must be mounted before any screen issues a query.
 */

import { persistOptions, queryClient } from '@/services/queryClient';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View } from 'react-native';
import type { ReactNode } from 'react';
import '@/i18n';

export function AppProviders({
  children,
  onLayout,
}: {
  children: ReactNode;
  onLayout?: () => void;
}) {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
          <ThemeProvider>
            <ThemedRoot onLayout={onLayout}>{children}</ThemedRoot>
          </ThemeProvider>
        </PersistQueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Paints the themed background behind the navigator.
 *
 * Without this the window shows the OS default white during screen transitions,
 * which flashes distractingly in dark mode.
 */
function ThemedRoot({ children, onLayout }: { children: ReactNode; onLayout?: () => void }) {
  const theme = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }} onLayout={onLayout}>
      {children}
    </View>
  );
}
