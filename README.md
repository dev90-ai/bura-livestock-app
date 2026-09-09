# Bura Livestock

A centralised livestock identification, traceability, trading and meat
processing platform for Bura, Tana River County.

Livestock information in Bura is fragmented and paper-based. An animal changes
hands several times between the pastoralist and the meat counter, and at no
point is there a reliable record of where it came from, who owned it, whether it
was healthy, or whether it was legitimately acquired.

This platform gives every animal **one digital identity**, carried by a
QR-coded ear tag, and follows that identity through the whole chain:

> Registered → Identified → Health-verified → Listed → Traded → Ownership
> transferred → Moved → Received by processor → Inspected → Slaughtered →
> Processed into a meat batch → Traceable back to the original farmer.

---

## Running it

Requires Node 20.19.4+ and the **Expo Go** app on your phone (SDK 57).

```bash
npm install
npm run mobile
```

Scan the QR code in the terminal with Expo Go.

| Command | Does |
|---|---|
| `npm run mobile` | Start the Expo dev server |
| `npm run mobile:android` | Start and open on Android |
| `npm run typecheck` | Typecheck every workspace |
| `npm run lint` | Lint every workspace |
| `npm run test` | Test every workspace |

---

## Layout

```
apps/mobile      Expo SDK 57 · expo-router · TypeScript strict
packages/core    @bura/core — domain model, contracts, tokens
docs/            Architecture, permission matrix
```

`@bura/core` holds everything the mobile app and the future admin console must
agree on: the controlled vocabulary, entity shapes, validation schemas, state
machines and design tokens. It is the single source of truth, consumed as
TypeScript source with no build step.

---

## Documentation

- [Architecture](./docs/ARCHITECTURE.md) — layering, the API adapter, state
  ownership, platform decisions and why
- [Permission matrix](./docs/PERMISSIONS.md) — who may do what, and the rules
  the database will enforce

---

## Delivery status

Built strictly in order. Each phase is tested and demonstrable before the next
begins.

| # | Phase | Status |
|---|---|---|
| 1 | Project setup, theme tokens, navigation shell, domain contracts | **Done** |
| 2 | Authentication: onboarding, role selection, sign-up, OTP, biometrics | Next |
| 3 | Reference data, farmer profile, livestock registration, photos | |
| 4 | Animal ID generation, QR generation, tag printing, animal profile | |
| 5 | QR scanning, signature validation, role-aware resolution, scan logging | |
| 6 | Traceability event system and timeline | |
| 7 | Health records, vaccinations, verification, vet officer permissions | |
| 8 | Marketplace: listings, search, filters, saved searches, comparison | |
| 9 | Offers, counter-offers, messaging, transaction state machine | |
| 10 | M-Pesa payments, ownership transfer, certificates, ratings | |
| 11 | Movement permits and anti-theft registry | |
| 12 | Processing, meat batches, public consumer trace | |
| 13 | Notifications across in-app, push and SMS | |
| 14 | Admin web console | |
| 15 | Offline queue and synchronisation | |
| 16 | Localisation, accessibility, security audit, performance, release | |
| 17 | Supabase backend replacing the mock adapter | |

The frontend is built first against a **mock adapter** implementing the same
`BuraApi` interface the Supabase adapter will implement later, so swapping the
backend changes no screen code.

---

## What phase 1 delivered

- npm workspaces monorepo, Expo SDK 57 verified against its own compatibility
  manifest — `expo-doctor` passes 21/21
- The complete controlled vocabulary: 30 enums mapping 1:1 to future PostgreSQL
  enum types
- Entity models for every table in the schema
- The full `BuraApi` contract — 14 service interfaces
- The transaction state machine as a declarative edge list, with the authorised
  actor and named guards on every transition
- The twelve marketplace business rules as testable predicates
- Animal-code and QR payload codecs, with signing deliberately absent
  client-side
- "Tana Savanna" design tokens, light and dark, with WCAG-checked status roles
- Shared UI primitives: Text, Button, Card, StatusPill, EmptyState, Screen
- Role-aware tab shells for farmer and trader, with the raised centre scan
  action
- English and Kiswahili bundles, typed so an untranslated key fails the build

---

## Licence

Built for Tana River County. Not yet licensed for redistribution.
