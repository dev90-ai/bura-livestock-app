/**
 * The API client.
 *
 * Screens and hooks import `api` from here and nothing else. Which adapter
 * backs it is decided by `EXPO_PUBLIC_API_ADAPTER`, so moving to Supabase in
 * phase 17 is an environment change plus one new module — no screen edit.
 *
 * Services not yet implemented are absent from `api` rather than stubbed with
 * throwing placeholders: a missing property is a compile error at the call
 * site, which is a far better signal than a runtime crash in front of a user.
 */

import { MockAuthApi } from './mock/MockAuthApi';
import { SupabaseAuthApi } from './supabase/SupabaseAuthApi';
import { ApiAdapterKind, env } from '@/config/env';
import type { AuthApi } from '@bura/core';

export type AdapterKind = ApiAdapterKind;

export function activeAdapter(): ApiAdapterKind {
  return env.apiAdapter;
}

/** The slice of `BuraApi` that exists today. Grows one service per phase. */
export interface ImplementedApi {
  readonly auth: AuthApi;
}

function createClient(): ImplementedApi {
  switch (env.apiAdapter) {
    case ApiAdapterKind.SUPABASE:
      return { auth: new SupabaseAuthApi() };
    case ApiAdapterKind.MOCK:
      return { auth: new MockAuthApi() };
  }
}

export const api: ImplementedApi = createClient();
