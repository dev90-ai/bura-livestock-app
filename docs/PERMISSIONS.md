# Permission matrix

The authoritative statement of who may do what. Every row becomes an RLS policy
or a check inside a `SECURITY DEFINER` function when the backend lands in phase
17.

**The governing rule:** the client is assumed hostile. Nothing in this document
may be enforced only in the app. Every entry is re-derived server-side from
`profiles.role`, read through a `SECURITY DEFINER` helper — never from a JWT
claim the client can influence, and never from a role value sent in a request
body.

Legend: **✓** allowed · **own** only rows they own · **—** denied ·
**redacted** allowed but with fields stripped server-side

---

## Roles

| Role | Who | Console |
|---|---|---|
| `FARMER` | Pastoralist / livestock owner. Source of record. | Mobile |
| `BUYER` | Trader, butchery, abattoir or exporter. Buys and processes. | Mobile |
| `ADMIN` | County staff. Verification, enforcement, oversight. | Web |

`ADMIN` carries an `admin_scope` sub-role. A **veterinary officer** is
`ADMIN` + `VET_OFFICER`, not a fourth account type: they verify health, issue
permits and raise outbreak alerts, but cannot manage users or settings.

| Capability | `SUPER_ADMIN` | `COUNTY_ADMIN` | `VET_OFFICER` |
|---|---|---|---|
| Verify animal health | ✓ | ✓ | ✓ |
| Issue / revoke movement permits | ✓ | ✓ | ✓ |
| Raise outbreak alerts | ✓ | ✓ | ✓ |
| Approve user / business verification | ✓ | ✓ | — |
| Resolve disputes | ✓ | ✓ | — |
| Suspend or delete users | ✓ | ✓ | — |
| Change a user's role | ✓ | — | — |
| System settings and feature flags | ✓ | — | — |
| Read audit logs | ✓ | ✓ | — |

---

## Core entities

| Entity | Action | Farmer | Buyer | Admin | Notes |
|---|---|---|---|---|---|
| `profiles` | read own | ✓ | ✓ | ✓ | |
| | read other | redacted | redacted | ✓ | Third parties resolve to `PublicProfile`, which has no national ID or phone **by shape**, not by hiding |
| | update own | ✓ | ✓ | ✓ | Role, verification status and account status are not writable by the owner |
| | change role | — | — | `SUPER_ADMIN` | Writes an audit entry |
| `farmer_profiles` | read | own | — | ✓ | National ID never leaves the owner/admin boundary |
| `business_profiles` | read | redacted | own | ✓ | Buyers see business name and verification only |
| `user_documents` | create | own | own | — | |
| | read | own | own | ✓ | |
| | approve / reject | — | — | ✓ | |
| `animals` | create | ✓ | — | — | Only farmers register animals |
| | read | own | redacted | ✓ | A buyer sees identity, health and verification; not the owner's contact details |
| | update descriptive fields | own | — | ✓ | |
| | update identity fields | own, **before verification only** | — | ✓ | Locks on verification |
| | update `status` | — | — | — | **Nobody.** Derived by the trace-event function |
| | delete | — | — | — | **Nobody.** Soft delete via `archived_at` |
| `animal_photos` | create / delete | own | — | ✓ | |
| `animal_qr_codes` | create | — | — | — | Server-issued during registration; the HMAC secret never reaches a client |
| | read | own | redacted | ✓ | |
| `animal_trace_events` | insert | — | — | — | **Nobody directly.** Appended by triggers inside the action's own transaction |
| | read | own | redacted | ✓ | Actor names masked per viewer |
| | update / delete | — | — | — | **Nobody.** Grants revoked entirely |
| `animal_ownership_history` | read | own | redacted | ✓ | Append-only |
| `qr_scan_logs` | insert | — | — | — | Written server-side by `resolveScan` |
| | read | own animals | own scans | ✓ | An owner sees who scanned their animal |

---

## Health and veterinary

| Entity | Action | Farmer | Buyer | Vet officer | Notes |
|---|---|---|---|---|---|
| `animal_health_records` | create | own | — | ✓ | A farmer may record; only a vet officer may *verify* |
| | read | own | redacted | ✓ | Buyers see outcomes, not medicine names or dosages |
| `animal_verifications` | request | own | — | — | |
| | approve / reject | — | — | ✓ | |
| `outbreak_alerts` | create | — | — | ✓ | Broadcast by ward and species |
| | read | ✓ | ✓ | ✓ | Public within the county |

---

## Marketplace and trade

| Entity | Action | Seller | Buyer | Admin | Guard |
|---|---|---|---|---|---|
| `livestock_listings` | create | own animal | — | — | Rules 3, 4, 6, 7: must own it, it must be verified, not flagged, not sold, not processed, withdrawal period elapsed |
| | read | ✓ | ✓ | ✓ | Active listings are public to authenticated users |
| | update / withdraw | own | — | ✓ | |
| `offers` | create | — | ✓ | — | Unverified buyers capped at a configurable ceiling (rule 7) |
| | read | on own listing | own | ✓ | |
| | accept / reject | on own listing | — | ✓ | Accepting auto-rejects competing offers (rule 5) |
| | counter | ✓ | ✓ | — | |
| `transactions` | create | — | — | — | Created only by `acceptOffer` |
| | read | party | party | ✓ | |
| | transition status | via function | via function | via function | Only `fn_transaction_transition`; illegal edges rejected in the database |
| | delete | — | — | — | **Nobody** (rule 9) |
| `payments` | create | — | ✓ | — | STK push initiated from an Edge Function |
| | mark confirmed | — | — | — | **Nobody.** Only the Daraja callback, authenticated server-side |
| | read | party | party | ✓ | |
| `disputes` | raise | party | party | — | |
| | rule on | — | — | ✓ | |
| `ratings` | create | after completion | after completion | — | One per party per transaction |
| `messages` | create / read | thread party | thread party | ✓ (dispute only) | Retained for dispute resolution |

---

## Movement, enforcement and processing

| Entity | Action | Farmer | Buyer | Vet officer | County admin |
|---|---|---|---|---|---|
| `movement_permits` request | ✓ | ✓ | — | — |
| `movement_permits` approve / reject / revoke | — | — | ✓ | ✓ |
| `movement_permits` verify at checkpoint | ✓ | ✓ | ✓ | ✓ |
| `theft_reports` create | own animal | — | — | — |
| `theft_reports` read | own | flag visible on scan | ✓ | ✓ |
| `theft_reports` clear flag | request only | — | — | ✓ |
| `processing_facilities` manage | — | own | — | ✓ |
| `processing_records` create | — | own facility | — | ✓ |
| `inspections` record | — | own facility | ✓ | ✓ |
| `meat_batches` create | — | own facility | — | — |
| `meat_batches` read | source animal's farmer | own | — | ✓ |

---

## The scan boundary

What a scan returns is decided **server-side** by `resolveScan`, from the
scanner's role and their relationship to the animal. The UI renders what it is
given; it never filters.

| Scanner | Sees | Actions offered |
|---|---|---|
| Owner | Full record, full trace, contact details of counterparties | Manage, list for sale, request verification, report stolen |
| Other farmer | Identity, species, verification badge, flag status | — |
| Buyer | Identity, health outcome, verification, sale status, **redacted** trace | Make offer, check against stolen registry |
| Processor (current owner) | Full record plus processing history | Confirm receipt, record inspection, record slaughter |
| Vet officer | Full health record and trace | Verify health, issue permit |
| Admin | Everything plus audit data | All, including flag/unflag |
| **Unauthenticated** | **Nothing.** An animal code never resolves anonymously | — |

The previous owner always appears as a **masked name** (`A. Ochieng`) to anyone
who is not that owner or an administrator. Never a phone number, never a
national ID.

### Public meat trace — the one anonymous route

Scanning a **meat batch** label without logging in resolves a deliberately
minimal page: species and breed, county and ward, an opaque farm reference,
verification status, inspection outcomes, slaughter date, facility, and a
simplified journey.

No names. No prices. No contact details. No GPS. No animal code.

---

## Cross-cutting rules

1. **Default deny.** RLS is enabled on every table with no permissive fallback.
   A table with no policy is unreadable, including by a bug.
2. **Role is read from `profiles`,** through a `SECURITY DEFINER` helper — never
   from a client-supplied value or an influenceable JWT claim.
3. **Privileged writes go through functions,** not direct table writes.
   Ownership never changes by `UPDATE` from a client.
4. **Trace events and audit logs are insert-only.** `UPDATE` and `DELETE` grants
   are revoked, so immutability does not depend on a policy being correct.
5. **Nothing traceable is hard-deleted.** Soft delete everywhere; a deactivated
   animal stays fully traceable.
6. **Storage is private.** Images are served by short-lived signed URLs; MIME
   type and size are validated on upload; EXIF is stripped except the GPS the
   app deliberately recorded.
7. **Rate limits** apply to login, OTP, password reset, scanning, offers and
   report generation — by IP *and* by identifier, with progressive lockout.
8. **Every auth event is audited:** sign-up, login, failed login, password
   reset, role change, device revocation.
9. **Data minimisation.** National ID and phone are visible only to the owner
   and to administrators — never through a scan, never in a public trace.
10. **Deletion under the Data Protection Act 2019** anonymises the personal
    record while preserving the traceability chain in de-identified form.
