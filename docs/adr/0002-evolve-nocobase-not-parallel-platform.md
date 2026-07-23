# ADR-0002: Evolve NocoBase in place; implement enterprise capabilities as plugins

## Status
Accepted (2026-07-23)

## Context
The enterprise platform specification demands control-plane constructs
(organizations, workspaces, application registry, environments, releases,
governance) that NocoBase v2.1.29 does not have. Two ways to get there:
build a separate control-plane service beside NocoBase, or extend the
existing microkernel.

## Decision
Extend the existing microkernel. Every new capability ships as a plugin under
`packages/plugins/@nocobase/plugin-*` following the existing scaffold (server
entry, client-v2 entry, collections, migrations, ACL, locales, tests). Core
(`packages/core/*`) is only touched for cross-cutting mechanisms that plugins
cannot provide (e.g. tenancy context propagation, security middleware
defaults).

## Consequences
- Reuses plugin lifecycle, migration framework (Umzug, phase-based, `down()`
  rollback), ACL enforcement, i18n, and the test harness.
- Existing applications keep working; upgrade path is `yarn nocobase upgrade`.
- Constraint inherited: new UI is built on the modern client (client-v2 /
  FlowEngine); the legacy client must never be imported from modern code.
- Constraint inherited: server tests run sequentially.
