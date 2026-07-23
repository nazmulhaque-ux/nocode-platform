# ADR-0004: Production tenancy — database-per-tenant first, shared-schema later

## Status
Proposed (2026-07-23) — direction accepted; implementation lands in Phase 2/3.

## Context
Spec §20 demands selectable tenancy models with verified isolation. The
existing `plugin-multi-app-manager` declares itself unsuitable for
production, but its underlying mechanism — `AppSupervisor` booting fully
separate `Application` instances with their own database/schema — is the
strongest isolation primitive already in the codebase. Nothing in core
propagates a tenant context per request (verified: no tenant scoping exists),
so a shared-schema row-discriminator model would require invasive changes to
every query path and carries the highest leakage risk.

## Decision
1. **First supported model: database-per-tenant (or schema-per-tenant on
   PostgreSQL)** built on a new production-grade tenant manager that reuses
   `AppSupervisor`, with: tenant registry (extends ADR-0003 registry),
   per-tenant encrypted DB credentials (existing `aes-encryptor`), tenant
   quotas/suspension, tenant-scoped backups via `plugin-backups`, and
   tenant-aware routing at the gateway (host/domain → app mapping already
   supported).
2. **Shared-database row-level tenancy is deferred** until a tenant-context
   middleware and repository-level scoping exist in core with automated
   leakage tests; it will be introduced as an opt-in model, never the default.
3. **Mandatory isolation test suite**: two seeded tenants; assert no
   cross-tenant access via REST, workflow execution, files, search, and
   cache keys. Runs in CI for every tenancy-related change.

## Consequences
- Highest isolation with the least new attack surface; cost is more DBs to
  operate (acceptable for the initial enterprise target).
- `plugin-multi-app-manager` remains deprecated/demo-only and will be
  excluded from production presets.
- The gateway keeps one process space per node for all tenant apps initially;
  per-tenant worker pools become a Phase 8 scaling item.
