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
import { MockLivestockApi } from './mock/MockLivestockApi';
import { MockNotificationApi } from './mock/MockNotificationApi';
import { MockPaymentsApi } from './mock/MockPaymentsApi';
import { MockProcessingApi } from './mock/MockProcessingApi';
import { MockTradingApi } from './mock/MockTradingApi';
import { SupabaseAuthApi } from './supabase/SupabaseAuthApi';
import { SupabaseLivestockApi } from './supabase/SupabaseLivestockApi';
import { SupabaseNotificationApi } from './supabase/SupabaseNotificationApi';
import { SupabasePaymentsApi } from './supabase/SupabasePaymentsApi';
import { SupabaseProcessingApi } from './supabase/SupabaseProcessingApi';
import { SupabaseTradingApi } from './supabase/SupabaseTradingApi';
import type { LivestockApi } from './livestock';
import type { PaymentsApi } from './payments';
import type { ProcessingApi } from './processing';
import type { TradingApi } from './trading';
import { ApiAdapterKind, env } from '@/config/env';
import { useSessionStore } from '@/stores/session';
import type { AuthApi, NotificationApi, Uuid } from '@bura/core';

export type AdapterKind = ApiAdapterKind;

export function activeAdapter(): ApiAdapterKind {
  return env.apiAdapter;
}

/** The slice of `BuraApi` that exists today. Grows one service per phase. */
export interface ImplementedApi {
  readonly auth: AuthApi;
  readonly notifications: NotificationApi;
  readonly livestock: LivestockApi;
  readonly trading: TradingApi;
  readonly processing: ProcessingApi;
  readonly payments: PaymentsApi;
}

/**
 * Who is signed in, read lazily.
 *
 * Only the mock needs this — it has no session of its own, so it cannot tell
 * whose inbox to serve. Against Supabase the answer comes from the access
 * token and RLS, which is why `SupabaseNotificationApi` takes no viewer.
 */
function currentViewerId(): Uuid | null {
  return useSessionStore.getState().profile?.id ?? null;
}

function createClient(): ImplementedApi {
  switch (env.apiAdapter) {
    case ApiAdapterKind.SUPABASE:
      return {
        auth: new SupabaseAuthApi(),
        notifications: new SupabaseNotificationApi(),
        livestock: new SupabaseLivestockApi(),
        trading: new SupabaseTradingApi(),
        processing: new SupabaseProcessingApi(),
        payments: new SupabasePaymentsApi(),
      };
    case ApiAdapterKind.MOCK:
      return {
        auth: new MockAuthApi(),
        notifications: new MockNotificationApi(currentViewerId),
        livestock: new MockLivestockApi(),
        trading: new MockTradingApi(currentViewerId),
        processing: new MockProcessingApi(),
        payments: new MockPaymentsApi(),
      };
  }
}

export const api: ImplementedApi = createClient();
