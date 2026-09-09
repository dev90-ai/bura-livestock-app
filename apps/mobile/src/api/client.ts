/**
 * The API client.
 *
 * Screens and hooks import `api` from here and nothing else. Which adapter
 * backs it is decided by `expo.extra.apiAdapter` in app.json, so switching to
 * Supabase in phase 17 is a config change plus one new module -- no screen edit.
 *
 * Services not yet implemented are absent from `api` rather than stubbed with
 * throwing placeholders: a missing property is a compile error at the call
 * site, which is a far better signal than a runtime crash in front of a user.
 */

import { MockAuthApi } from './mock/MockAuthApi';
import Constants from 'expo-constants';
import type { AuthApi } from '@bura/core';

export type AdapterKind = 'mock' | 'supabase';

export function activeAdapter(): AdapterKind {
  const configured = Constants.expoConfig?.extra?.['apiAdapter'];
  return configured === 'supabase' ? 'supabase' : 'mock';
}

/** The slice of `BuraApi` that exists today. Grows one service per phase. */
export interface ImplementedApi {
  readonly auth: AuthApi;
}

function createClient(): ImplementedApi {
  switch (activeAdapter()) {
    case 'supabase':
      // Phase 17. Failing loudly at startup beats silently falling back to mock
      // data in something a user might believe is real.
      throw new Error(
        'The Supabase adapter is not implemented yet. Set expo.extra.apiAdapter to "mock".',
      );
    case 'mock':
      return { auth: new MockAuthApi() };
  }
}

export const api: ImplementedApi = createClient();
