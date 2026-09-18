/**
 * The demo herd — deliberately empty.
 *
 * This file used to hold eight hand-written animals so every screen had
 * something to show before a backend existed. That is no longer true: animals
 * now live in Supabase, and a farmer registers their own.
 *
 * Seeded animals were actively harmful once the register went live. They made
 * a brand-new account look like it already had livestock, they appeared in
 * lists beside real records with no way to tell them apart, and a dashboard
 * could report "0 animals" while the activity feed beneath it described one by
 * name.
 *
 * The shape is kept because the mock adapter still implements the same
 * interface, and an empty herd is a legitimate state it should be able to
 * represent — a new user has exactly this.
 */

import type { AnimalSummary, Uuid } from '@bura/core';

export interface SeededAnimal extends AnimalSummary {
  readonly ownerId: Uuid;
  readonly locationId: Uuid;
  readonly colourMarkings: string;
  readonly distinguishingFeatures: string | null;
  readonly registeredAt: string;
  readonly askingPrice: number | null;
}

/**
 * No animals ship with the app.
 *
 * Anything the user sees, the user put there.
 */
export const SEEDED_ANIMALS: readonly SeededAnimal[] = [];

/**
 * The highest sequence issued per species.
 *
 * Empty, so the mock's own registration starts at one. Against Supabase the
 * real sequence issues codes instead, inside the registering transaction.
 */
export const SEEDED_COUNTERS: Record<string, number> = {};
