/**
 * Bridge between the signed-in account and the seeded demo data.
 *
 * Auth moved to Supabase before livestock did, which left a gap nothing
 * flagged: `profile.id` is now a real Supabase UUID, while the seeded herd is
 * still keyed by fixture ids of the form `u5e70000-...`. Every owner-scoped
 * lookup — the farmer's herd, his listings, his sales, his dashboard figures —
 * silently matched nothing and rendered as empty.
 *
 * Silently, because an owner with no animals is a legitimate state: a farmer
 * who has registered none looks exactly like this. There was nothing to throw.
 *
 * Phone number is the join key. It is unique in both worlds, and the five
 * presentation accounts were seeded into Supabase with the same numbers the
 * fixtures use.
 *
 * This whole module disappears when animals move to Supabase and the herd is
 * keyed by the real profile id. Until then, deleting it silently empties four
 * screens, so it is deliberately one exported function with one job.
 */

import { MOCK_ACCOUNTS } from './seed/users';
import { useProfile } from '@/stores/session';
import type { Profile, Uuid } from '@bura/core';

/**
 * The demo-data id for a signed-in profile.
 *
 * Falls back to the profile's own id when there is no fixture counterpart —
 * an account created through sign-up, for instance. That account genuinely has
 * no seeded animals, so an empty herd is then the correct answer rather than a
 * bug.
 */
export function demoOwnerId(profile: Profile | null): Uuid {
  if (profile === null) return '' as Uuid;

  const match = MOCK_ACCOUNTS.find((a) => a.profile.phone === profile.phone);
  return match?.profile.id ?? (profile.id as Uuid);
}

/** Hook form, for screens that read the session directly. */
export function useDemoOwnerId(): Uuid {
  return demoOwnerId(useProfile());
}
