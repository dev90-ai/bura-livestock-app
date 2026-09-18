/**
 * The Supabase client, and where its session is kept.
 *
 * Supabase persists the session through whatever storage adapter it is given.
 * The default on React Native is AsyncStorage, which is plain text on disk --
 * unacceptable for a refresh token, which is a bearer credential valid for
 * weeks.
 *
 * `expo-secure-store` is the right home (Keychain on iOS, EncryptedSharedPrefs
 * on Android) but it caps a value at roughly 2 KB, and a Supabase session
 * carrying a JWT with claims routinely exceeds that. The adapter below chunks
 * across several keys and reassembles on read.
 */

import { env } from '@/config/env';
import type { Database } from '@bura/core/database/generated';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupportedStorage } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { AppState, Platform } from 'react-native';

/** Comfortably under SecureStore's limit, leaving room for the key itself. */
const CHUNK_SIZE = 1800;

/** How many chunks a single value may occupy before we give up on it. */
const MAX_CHUNKS = 12;

const secureOptions: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

/**
 * SecureStore keys allow only alphanumerics, '.', '-' and '_'. Supabase keys
 * contain none of those problems today, but sanitising costs nothing and
 * avoids a silent write failure if that ever changes.
 */
function safeKey(key: string): string {
  return key.replace(/[^A-Za-z0-9._-]/g, '_');
}

const chunkedSecureStorage: SupportedStorage = {
  async getItem(key) {
    const base = safeKey(key);
    const header = await SecureStore.getItemAsync(base, secureOptions);
    if (header === null) return null;

    const count = Number.parseInt(header, 10);
    // A value small enough to fit in one slot is stored verbatim, so a
    // non-numeric header means "this is the value".
    if (!Number.isInteger(count) || count < 1 || count > MAX_CHUNKS) return header;

    const parts: string[] = [];
    for (let i = 0; i < count; i += 1) {
      const part = await SecureStore.getItemAsync(`${base}.${i}`, secureOptions);
      // A missing chunk means a partial write. Treat the whole value as absent
      // rather than handing Supabase a truncated, unparseable session.
      if (part === null) return null;
      parts.push(part);
    }
    return parts.join('');
  },

  async setItem(key, value) {
    const base = safeKey(key);
    await clearChunks(base);

    if (value.length <= CHUNK_SIZE) {
      await SecureStore.setItemAsync(base, value, secureOptions);
      return;
    }

    const count = Math.ceil(value.length / CHUNK_SIZE);
    if (count > MAX_CHUNKS) {
      throw new Error(`Session too large for secure storage (${value.length} bytes)`);
    }

    // Chunks first, header last: if the write is interrupted, the header is
    // absent and getItem reports nothing rather than something half-written.
    for (let i = 0; i < count; i += 1) {
      await SecureStore.setItemAsync(
        `${base}.${i}`,
        value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE),
        secureOptions,
      );
    }
    await SecureStore.setItemAsync(base, String(count), secureOptions);
  },

  async removeItem(key) {
    const base = safeKey(key);
    await clearChunks(base);
    await SecureStore.deleteItemAsync(base, secureOptions).catch(() => undefined);
  },
};

async function clearChunks(base: string): Promise<void> {
  for (let i = 0; i < MAX_CHUNKS; i += 1) {
    await SecureStore.deleteItemAsync(`${base}.${i}`, secureOptions).catch(() => undefined);
  }
}

/**
 * SecureStore does not exist on web. AsyncStorage is the only option there,
 * and the trade-off is explicit rather than accidental.
 */
const storage: SupportedStorage =
  Platform.OS === 'web' ? (AsyncStorage as unknown as SupportedStorage) : chunkedSecureStorage;

export const supabase = createClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
  auth: {
    storage,
    autoRefreshToken: true,
    persistSession: true,
    // No URL to read a session out of in a native app; leaving this on causes
    // a needless parse on every launch.
    detectSessionInUrl: false,
    flowType: 'pkce',
  },
});

/*
 * Keep the session alive across backgrounding.
 *
 * `autoRefreshToken` runs on a timer, and a timer does not run while the app is
 * suspended. An access token lives one hour, so a phone locked over lunch comes
 * back with an expired token, no refresh having been attempted — every request
 * then fails, the profile resolves to null, and the interface renders as though
 * the user had no data at all. It looks like data loss and is not.
 *
 * Supabase expects the host app to drive the refresh loop from the platform's
 * own lifecycle, which is what this does: refresh while in front of the user,
 * stop when out of sight.
 */
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      void supabase.auth.startAutoRefresh();
    } else {
      void supabase.auth.stopAutoRefresh();
    }
  });

  // The listener only fires on a change, so the app being open right now has to
  // start it explicitly.
  if (AppState.currentState === 'active') {
    void supabase.auth.startAutoRefresh();
  }
}

export type SupabaseClientType = typeof supabase;
