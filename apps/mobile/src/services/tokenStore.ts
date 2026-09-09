/**
 * Token storage.
 *
 * Tokens go to `expo-secure-store` -- Keychain on iOS, EncryptedSharedPreferences
 * on Android -- never to AsyncStorage, which is plain text on disk (brief 4).
 *
 * SecureStore is unavailable on web, so there is an explicit in-memory fallback
 * rather than a silent failure that would look like "logged out at random".
 */

import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const ACCESS_KEY = 'bura.auth.access';
const REFRESH_KEY = 'bura.auth.refresh';
const EXPIRY_KEY = 'bura.auth.expires';

export interface StoredTokens {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly expiresAt: string;
}

/** Web fallback. Cleared on reload, which is the correct behaviour there. */
const memory = new Map<string, string>();

const isWeb = Platform.OS === 'web';

async function setItem(key: string, value: string): Promise<void> {
  if (isWeb) {
    memory.set(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

async function getItem(key: string): Promise<string | null> {
  if (isWeb) return memory.get(key) ?? null;
  return SecureStore.getItemAsync(key);
}

async function deleteItem(key: string): Promise<void> {
  if (isWeb) {
    memory.delete(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export const tokenStore = {
  async save(tokens: StoredTokens): Promise<void> {
    await Promise.all([
      setItem(ACCESS_KEY, tokens.accessToken),
      setItem(REFRESH_KEY, tokens.refreshToken),
      setItem(EXPIRY_KEY, tokens.expiresAt),
    ]);
  },

  async read(): Promise<StoredTokens | null> {
    try {
      const [accessToken, refreshToken, expiresAt] = await Promise.all([
        getItem(ACCESS_KEY),
        getItem(REFRESH_KEY),
        getItem(EXPIRY_KEY),
      ]);

      if (accessToken === null || refreshToken === null || expiresAt === null) {
        return null;
      }
      return { accessToken, refreshToken, expiresAt };
    } catch {
      // A keystore read can fail on a device whose credentials were invalidated
      // by a biometric change. Treat that as signed out rather than crashing.
      return null;
    }
  },

  async clear(): Promise<void> {
    await Promise.all([
      deleteItem(ACCESS_KEY),
      deleteItem(REFRESH_KEY),
      deleteItem(EXPIRY_KEY),
    ]).catch(() => {
      /* already gone */
    });
  },
};
