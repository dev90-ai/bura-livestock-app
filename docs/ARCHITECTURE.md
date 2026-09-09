# Architecture

## Repository shape

npm workspaces monorepo. The mobile app ships first; the admin console joins at
phase 14 and reuses the same domain package, so the model is never written
twice.

```
bura-livestock/
├── apps/
│   ├── mobile/          Expo SDK 57 · expo-router · TypeScript strict
│   └── admin/           Next.js App Router            (phase 14)
├── packages/
│   └── core/            @bura/core — the shared domain
└── docs/
```

`@bura/core` is consumed as TypeScript source (`"main": "src/index.ts"`), not as
a build artefact. Metro compiles it directly and hot-reloads edits; Next.js will
pick it up via `transpilePackages`. There is no build step to forget.

---

## Layering

```
screens (app/)              render data, raise callbacks — never query
   │
hooks (src/features/*/)     React Query wrappers, one per use case
   │
services (src/api/)         typed adapter implementing BuraApi
   │
@bura/core/api/contracts    the interface — the actual boundary
```

A screen that calls Supabase, `fetch`, or the mock store directly is a defect.
Business logic lives in hooks and services; components receive data and
callbacks.

---

## The API adapter

The whole backend sits behind one interface, `BuraApi`, declared in
`packages/core/src/api/contracts.ts`.

```
                    ┌─────────────────────┐
   screens ────────▶│   BuraApi (iface)   │
                    └──────────┬──────────┘
                    ┌──────────┴──────────┐
                    │                     │
            ┌───────▼──────┐     ┌────────▼────────┐
            │ MockAdapter  │     │ SupabaseAdapter │
            │  (phase 1–16)│     │   (phase 17)    │
            └──────────────┘     └─────────────────┘
```

Swapping the implementation changes **no screen code**. The mock persists a
seeded store to `expo-sqlite`, simulates latency and failure, and honours the
same idempotency and pagination contracts as the real backend — so the offline
queue, retry policy and error handling are all exercised for real long before
Supabase exists.

Selected by `expo.extra.apiAdapter` in `app.json`.

### Contract rules encoded in the interface

- **Cursor pagination everywhere.** Offset pagination skips and duplicates rows
  when the underlying list mutates, which it constantly does here.
- **`idempotencyKey` on every queueable write.** Generated once when the user
  commits, persisted with the queued item, reused on every retry. A flaky
  connection cannot create two animals.
- **`@requiresNetwork` on money and ownership.** Payments and transfers are
  never queued offline, and the UI says so plainly.
- **Third parties are `PublicProfile`,** a shape that structurally cannot carry
  a national ID or phone number. Redaction is a type, not a filter.

---

## State ownership

| Kind | Owner | Why |
|---|---|---|
| Server data | React Query | Caching, retry, background refresh, offline persistence |
| Session / role | Zustand (`src/stores/session`) | Small, synchronous, read during navigation |
| Tokens | `expo-secure-store` | Encrypted at rest; never in AsyncStorage or Zustand |
| Theme, language | AsyncStorage | Non-sensitive preferences |
| Offline write queue | `expo-sqlite` | Durable across cold starts |

React Query's cache is persisted to AsyncStorage so the app opens with useful
data instead of a spinner. **Scan results are explicitly excluded** from
persistence — brief rule 12 requires a scan to always hit the server, because a
cached answer could hide a theft flag raised minutes ago.

---

## Traceability is an event log

`animals.status` is a *derived convenience column*. The truth is
`animal_trace_events`, which is append-only.

Events are written by database triggers and `SECURITY DEFINER` functions **in
the same transaction as the action itself**, so an event cannot be missed, and
cannot be forged independently of the thing it describes. `UPDATE` and `DELETE`
grants on the table are revoked outright, so immutability does not depend on a
policy being written correctly.

---

## Identifiers and the QR codec

Animal codes are `{SPECIES}-{SEQUENCE}` — `COW-000125`, `GOT-004417`. Sequences
come from a per-species PostgreSQL sequence inside the registering transaction.
**Never generated client-side.**

The QR payload is compact and signed: `BLV1:COW-000125:8f3a2b` — namespace and
version, public code, truncated HMAC.

`parseQrPayload` deliberately **cannot** tell you whether a signature is valid:
that needs the HMAC secret, which never leaves the server. A successful parse
means only "this is shaped like one of our tags". Treating it as authentic would
be a forged-tag vulnerability, so resolution always round-trips to the server,
which validates the signature *and* decides what the scanner may see.

There is intentionally no client-side signing helper.

---

## Offline-first

Bura has intermittent connectivity and registration happens in the field, so
this is a core requirement rather than a refinement.

- Reference data and the user's own livestock are cached and refreshed on
  connect.
- Writes queue durably with an idempotency key and replay on reconnection.
- Photographs are compressed on-device and uploaded **separately** from the
  record, so a large image never blocks a registration.
- Money and ownership never queue.
- Conflict resolution is explicit: server-wins for status and ownership,
  last-write-wins for descriptive fields, and any discarded change is surfaced
  to the user rather than silently dropped.

---

## Security posture

Full detail in [PERMISSIONS.md](./PERMISSIONS.md). The short version:

- Default-deny RLS on every table.
- Role read from `profiles` server-side, never from a client-supplied value.
- Zod validation on the client **and again** on the server; the server schema is
  authoritative.
- No secrets in the mobile bundle. Daraja credentials, SMS keys and the
  service-role key live only in Edge Functions.
- The Daraja callback is the source of truth for payment — never the client's
  word that payment succeeded.
- Immutable audit log written by triggers; no client can insert into it.

---

## Platform decisions and why

| Decision | Rationale |
|---|---|
| **expo-router** over bare React Navigation | Deep linking comes free, which the QR scan flow and the public meat-trace page both need. It is React Navigation underneath. |
| **Headless `expo-router/ui` tabs** | The centre scan button is not a tab — it is a raised action overlapping the bar. A stock tab navigator cannot express that cleanly. |
| **`expo-sqlite` + AsyncStorage, not MMKV** | MMKV is a JSI native module and is **not bundled into Expo Go**; it would crash on launch. The brief sanctions either. |
| **Hierarchical Metro resolution left ON** | npm workspaces nests a dependency whenever the hoisted version conflicts (reanimated ships its own `semver`). Disabling lookup — the usual pnpm advice — hides those and breaks the bundle. |
| **Const objects, not TS `enum`** | Erasable syntax, plain-object output, and literal types that map 1:1 to PostgreSQL enums. |
| **Money as integer shillings** | No floats anywhere near a price. |
| **Timestamps as ISO strings** | They cross a JSON boundary and get persisted offline; a `Date` survives neither. |

---

## Versions

Pinned to the Expo SDK 57 compatibility manifest, not to "latest".

| | Version |
|---|---|
| Expo SDK | 57.0.21 |
| React Native | 0.86.3 |
| React | 19.2.3 |
| TypeScript | 6.0.3 |
| expo-router | 57.0.20 |

Expo Go 57.0.9 runs any `expo@57.x`. `npx expo-doctor` passes 21/21.

Note that SDK 57 pins React Native **0.86.3**, not the newer 0.87.1 — and that
`expo-router` 57 no longer depends on `@react-navigation/*`, having moved to its
own navigation core.
