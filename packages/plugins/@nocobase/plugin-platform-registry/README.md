# @nocobase/plugin-platform-registry

Control-plane registry for the enterprise platform (see `docs/adr/0003-platform-registry-plugin.md`):
a governed hierarchy of **organizations → workspaces → applications → environments → releases**.

## What it provides (current state)

- Five collections (`organizations`, `workspaces`, `applicationRegistry`,
  `environmentRegistry`, `releaseRegistry`) with:
  - stable UUID `key` per row plus human-readable unique `slug` (unique per parent level),
  - governance metadata on applications (owners, criticality, data
    classification, lifecycle stage, review date),
  - status lifecycles with archival instead of deletion,
  - `createdBy`/`updatedBy` tracking and collection-level logging.
- Server-side validation: slug format, enum values, semantic release versions.
- Referential guards: a row with dependents cannot be destroyed (archive it or
  remove dependents first).
- ACL: all registry actions are admin-gated behind the `pm.platform-registry`
  snippet; every mutation is registered with the core `AuditManager`.
- Idempotent seeding of a default organization/workspace on install.
- Localization: en-US, zh-CN, ar-SA.

## Explicitly not yet included

- Application Hub UI (modern client) — Phase 3 backlog.
- Environment promotion / release pipelines — Phase 6 backlog.
- Tenant binding (ADR-0004) — Phase 2/3 backlog.

## Usage

Enable via the plugin manager (`yarn pm enable platform-registry`). Registry
resources are then available under the standard REST API, e.g.
`GET /api/organizations:list` (admin role required).

## Tests

`yarn test packages/plugins/@nocobase/plugin-platform-registry/src/server/__tests__/platform-registry.test.ts`
