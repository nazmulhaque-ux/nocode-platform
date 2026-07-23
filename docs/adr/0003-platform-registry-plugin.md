# ADR-0003: Platform registry (organizations, workspaces, applications, environments, releases) as a single plugin

## Status
Accepted (2026-07-23)

## Context
Spec §7 requires a governed hierarchy — organization → workspace →
application → environment → release — with stable identifiers, ownership,
status, audit history and ACL on every level. NocoBase has users, roles and
departments, but no registry of applications or environments; the only
multi-app machinery (`plugin-multi-app-manager`) is deprecated and demo-only.

## Decision
Introduce `@nocobase/plugin-platform-registry` owning five collections:
`organizations`, `workspaces`, `applicationRegistry`, `environmentRegistry`,
`releaseRegistry`. It is registry-first: rows describe and govern
applications; actually *running* a registered application binds the registry
row to an application instance (main app or, later, tenant apps per
ADR-0004). This decouples governance metadata (owners, classification,
lifecycle) from runtime concerns, mirroring the Application-Hub pattern of
the benchmark products.

Key choices:
- UUID keys (`key` column) + unique human slugs; rows never hard-deleted while
  referenced — `status: archived` instead.
- Ownership fields reference `users`; ACL snippet grants full access to the
  admin role only, with dedicated scoped actions for owners.
- Every collection registers auditable actions with the core `AuditManager`.
- Localized UI (en + ar from day one) on the modern client.

## Alternatives considered
- Reusing `plugin-multi-app-manager`'s `applications` collection: rejected —
  the plugin is deprecated, couples registry rows to booted sub-apps, and its
  collection lacks governance metadata.
- One collection with a `type` discriminator: rejected — levels have distinct
  schemas/ACLs and will diverge further (environments get connector bindings,
  releases get package artifacts).

## Consequences
- Phase 2+ features (governance center, ALM, tenancy) attach to these
  collections instead of inventing their own hierarchies.
- Existing single-app installations see an empty registry until seeded; the
  plugin creates a default organization/workspace on install so the hierarchy
  is always navigable.
