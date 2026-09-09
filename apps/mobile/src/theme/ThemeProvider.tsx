/**
 * Theme context.
 *
 * Three modes: follow the system, force light, force dark. The choice is
 * persisted, so a user who forced light because the dark theme is unreadable in
 * bright sun does not have to re-choose on every launch.
 *
 * `useThemedStyles` is the only sanctioned way to build styles. It memoises per
 * theme object, so switching themes rebuilds stylesheets once rather than on
 * every render.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { darkTheme, lightTheme, type Theme } from '@bura/core';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  AccessibilityInfo,
  useColorScheme,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
  type ImageStyle,
} from 'react-native';

export type ThemePreference = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'bura.theme.preference';

interface ThemeContextValue {
  readonly theme: Theme;
  readonly preference: ThemePreference;
  readonly setPreference: (preference: ThemePreference) => void;
  /**
   * True when the OS asks for reduced motion. Animations must collapse to an
   * instant state change rather than merely running faster (brief 16).
   */
  readonly reduceMotion: boolean;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();

  // Light by default, not "follow the system".
  //
  // This app is used outdoors in bright sun far more often than at night, and
  // a phone left on dark mode made every role's screens open dark. "System"
  // remains available for anyone who wants their device setting honoured.
  const [preference, setPreferenceState] = useState<ThemePreference>('light');
  const [reduceMotion, setReduceMotion] = useState(false);

  // Restore the persisted preference. A failure here is non-fatal: the app
  // simply follows the system, which is the sane default anyway.
  useEffect(() => {
    let cancelled = false;
    void AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (cancelled) return;
        if (stored === 'light' || stored === 'dark' || stored === 'system') {
          setPreferenceState(stored);
        }
      })
      .catch(() => {
        /* keep the default */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (!cancelled) setReduceMotion(enabled);
      })
      .catch(() => {
        /* assume motion is fine */
      });

    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduceMotion,
    );
    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    void AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {
      /* preference is not worth failing a render over */
    });
  }, []);

  const theme = useMemo(() => {
    const resolved = preference === 'system' ? (systemScheme ?? 'light') : preference;
    return resolved === 'dark' ? darkTheme : lightTheme;
  }, [preference, systemScheme]);

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, preference, setPreference, reduceMotion }),
    [theme, preference, setPreference, reduceMotion],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

function useThemeContext(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (context === null) {
    throw new Error('useTheme must be used inside a ThemeProvider');
  }
  return context;
}

export function useTheme(): Theme {
  return useThemeContext().theme;
}

export function useThemePreference(): Pick<
  ThemeContextValue,
  'preference' | 'setPreference' | 'reduceMotion'
> {
  const { preference, setPreference, reduceMotion } = useThemeContext();
  return { preference, setPreference, reduceMotion };
}

/** Any style object a React Native component accepts. */
type NamedStyles = Record<string, ViewStyle | TextStyle | ImageStyle>;

/**
 * Build a stylesheet from the active theme, rebuilding only when the theme
 * object itself changes.
 *
 * The factory is captured on first render. Define it at module scope -- an
 * inline arrow would be a new function each render, and the cache would never
 * hit.
 */
export function useThemedStyles<T extends NamedStyles>(factory: (theme: Theme) => T): T {
  const theme = useTheme();
  const cache = useRef<{ theme: Theme; styles: T } | null>(null);

  if (cache.current === null || cache.current.theme !== theme) {
    cache.current = { theme, styles: factory(theme) };
  }
  return cache.current.styles;
}

export type Style<T> = StyleProp<T>;
