# @nocobase/plugin-audit-trail

Durable, tamper-evident audit store for the core `AuditManager` — the P0
replacement for the deprecated `plugin-audit-logs`, which wrote mutable rows
and is not shipped in production presets.

## What it provides

- **`auditTrail` collection** — append-only records carrying every field the
  core `AuditManager` emits (who/what/where/result: user, role, resource,
  action, source/target record, IP, UA, status, metadata) plus a `seq` total
  order and a `prevHash`/`hash` chain.
- **`DatabaseAuditLogger`** — registered as the app's audit logger (only if no
  other logger is already set, so a commercial audit plugin is never silently
  overridden). Each record's SHA-256 `hash` covers its content plus the
  previous record's hash, so deleting, reordering, or modifying any record is
  detectable. Appends are serialized through the lock manager, so the chain
  stays consistent across the `AuditManager`'s un-awaited `log()` calls and
  across instances when a Redis lock adapter is configured. A logging failure
  is swallowed (logged to the app logger) and never breaks the audited request.
- **Append-only enforcement** — database hooks reject every update/delete on
  the collection; no create/update/destroy action is exposed over the API.
  Only retention pruning may delete, via an internal option.
- **Chain verification** — `logger.verify()` (and the read-only
  `auditTrail:verify` action) walks the chain, recomputes every hash and
  checks every link, reporting the first `seq` where integrity breaks.
- **Retention** — `pruneOlderThan(date)` removes an oldest-first prefix;
  verification tolerates the pruned prefix by treating the earliest remaining
  record as an anchor.
- **Read-only ACL** — actions gated behind the `pm.audit-trail` snippet
  (list/get/verify only). Localization: en-US, zh-CN, ar-SA.

## What it deliberately does not do

- No admin UI yet (read via the REST API / `verify` action) — a later phase.
- No automatic retention scheduler; call `pruneOlderThan` from a scheduled job
  with your retention policy. Pruning removes the tamper-evidence for the
  pruned window (expected — those records are gone), while the retained window
  stays fully verifiable.

## Operational note

Serializing every audit append behind a lock guarantees a consistent chain but
means audit writes are sequential. For very high write volumes, run a Redis
lock adapter and monitor append latency; the chain design intentionally trades
throughput for tamper-evidence.

## Tests

`yarn test packages/plugins/@nocobase/plugin-audit-trail/src/server/__tests__/audit-trail.test.ts`

Covers hashing determinism, chain construction, intact-chain verification,
content-tampering detection (direct DB edit), deletion detection, append-only
enforcement, retention pruning + post-prune verification, and the read-only ACL.
