/**
 * `NotificationApi` backed by the in-memory demo world.
 *
 * Rows are derived from the seeded herd rather than invented, so a
 * notification about COW-000001 refers to an animal the marketplace actually
 * lists. Read state lives in a module-level set: it survives navigation, and a
 * reload resets the demo, which is what you want when rehearsing.
 */

import { ALL_ANIMALS } from './db';
import { uid } from './seed/users';
import {
  ApiError,
  ApiErrorCode,
  NotificationCategory,
  NotificationType,
  type Notification,
  type NotificationApi,
  type NotificationChannel,
  type NotificationPreference,
  type Page,
  type PageRequest,
  type Uuid,
} from '@bura/core';

/** Ids marked read during this session. */
const read = new Set<string>();

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3_600_000).toISOString();
}

function codeOf(index: number): string {
  return ALL_ANIMALS[index]?.code ?? 'COW-000001';
}

interface Seed {
  readonly owner: Uuid;
  readonly type: NotificationType;
  readonly category: NotificationCategory;
  readonly params: Record<string, string | number>;
  readonly hours: number;
  readonly deepLink: string | null;
}

const SEEDS: readonly Seed[] = [
  {
    owner: uid(1),
    type: NotificationType.OFFER_RECEIVED,
    category: NotificationCategory.TRADING,
    params: { buyer: 'Amina Salim', amount: '18,000', code: codeOf(2) },
    hours: 5,
    deepLink: `/animal/${codeOf(2)}`,
  },
  {
    owner: uid(1),
    type: NotificationType.ANIMAL_VERIFIED,
    category: NotificationCategory.HEALTH,
    params: { code: codeOf(0), actor: 'Dr Omar Hassan' },
    hours: 26,
    deepLink: `/animal/${codeOf(0)}`,
  },
  {
    owner: uid(3),
    type: NotificationType.PERMIT_APPROVED,
    category: NotificationCategory.MOVEMENT,
    params: { code: codeOf(4), from: 'Hirimani', to: 'Hola' },
    hours: 3,
    deepLink: `/animal/${codeOf(4)}`,
  },
  {
    owner: uid(5),
    type: NotificationType.OUTBREAK_ALERT,
    category: NotificationCategory.HEALTH,
    params: { disease: 'Lumpy skin disease', ward: 'Hirimani' },
    hours: 8,
    deepLink: null,
  },
  {
    owner: uid(6),
    type: NotificationType.PROCESSING_UPDATE,
    category: NotificationCategory.PROCESSING,
    params: { code: codeOf(6), stage: 'received', facility: 'Bura Modern Abattoir' },
    hours: 2,
    deepLink: `/animal/${codeOf(6)}`,
  },
  {
    owner: uid(7),
    type: NotificationType.SYSTEM_ANNOUNCEMENT,
    category: NotificationCategory.ACCOUNT,
    params: { note: 'Quarterly livestock census opens on 1 October.' },
    hours: 30,
    deepLink: null,
  },
];

function build(seed: Seed, index: number): Notification {
  const id = `n0t1f000-0000-4000-8000-${String(index + 1).padStart(12, '0')}` as Uuid;
  return {
    id,
    profileId: seed.owner,
    notificationType: seed.type,
    category: seed.category,
    titleKey: `notification.${seed.type}.title`,
    bodyKey: `notification.${seed.type}.body`,
    params: seed.params,
    readAt: read.has(id) ? new Date().toISOString() : null,
    createdAt: hoursAgo(seed.hours),
    deepLink: seed.deepLink,
  };
}

export class MockNotificationApi implements NotificationApi {
  /**
   * Whose inbox to serve.
   *
   * The mock has no session of its own, so the caller supplies it. The Supabase
   * adapter needs no equivalent: RLS decides there.
   */
  constructor(private readonly viewerId: () => Uuid | null) {}

  private mine(): Notification[] {
    const viewer = this.viewerId();
    if (viewer === null) return [];
    return SEEDS.map(build)
      .filter((n) => n.profileId === viewer)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async list(page: PageRequest, unreadOnly = false): Promise<Page<Notification>> {
    const limit = Math.min(page.limit ?? 20, 50);
    const all = unreadOnly ? this.mine().filter((n) => n.readAt === null) : this.mine();

    // Same cursor rule as the Supabase adapter: everything older than the
    // cursor, newest first. Keeping the semantics identical is the point of
    // having two adapters behind one interface.
    const after =
      page.cursor == null ? all : all.filter((n) => n.createdAt < (page.cursor as string));
    const items = after.slice(0, limit);
    const last = items[items.length - 1];

    return {
      items,
      nextCursor: items.length === limit && last !== undefined ? last.createdAt : null,
      totalCount: all.length,
    };
  }

  async getUnreadCount(): Promise<number> {
    return this.mine().filter((n) => n.readAt === null).length;
  }

  async markRead(notificationIds: readonly Uuid[]): Promise<void> {
    for (const id of notificationIds) read.add(id);
  }

  async markAllRead(): Promise<void> {
    for (const n of this.mine()) read.add(n.id);
  }

  async getPreferences(): Promise<readonly NotificationPreference[]> {
    return [];
  }

  async setPreference(): Promise<void> {
    // Preferences have no effect while everything is in-memory; silently
    // accepting is closer to the real behaviour than throwing.
  }

  async registerPushToken(): Promise<void> {
    throw new ApiError(
      ApiErrorCode.SERVER_ERROR,
      'Push tokens require the Supabase adapter',
    );
  }
}
