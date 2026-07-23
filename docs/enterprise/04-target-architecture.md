# Target Architecture — Enterprise Platform on the NocoBase Microkernel

Principle (spec §1, §48): evolve the existing architecture; no parallel
platform. Every new capability is a plugin under
`packages/plugins/@nocobase/plugin-*` unless it must live in core.

## Plane mapping

| Spec plane | Realization |
|---|---|
| **Control plane** | New `plugin-platform-registry` (organizations, workspaces, application registry, environment registry, release registry — see ADR-0003) + existing `plugin-users`, `plugin-departments`, `plugin-acl`, `plugin-environment-variables`, `plugin-license`. Tenant management per ADR-0004. |
| **Runtime plane** | Existing kernel: `@nocobase/server` gateway + `AppSupervisor`, `@nocobase/database`, `plugin-workflow`, `plugin-file-manager`, `plugin-notification-manager`, `plugin-async-task-manager`. Hardening: Redis adapters for queue/lock/pub-sub, WORKER_MODE-based worker pools. |
| **Builder plane** | Modern client (`@nocobase/client-v2` + FlowEngine) as default; legacy client maintained for existing apps with migration tooling. Data-model designer extends `plugin-data-source-main` + `plugin-graph-collection-manager`. Workflow designer extends `plugin-workflow` client. |
| **Extension plane** | Existing plugin SDK (`@nocobase/server` Plugin class, `create-nocobase-app`, `nb` CLI generators), `plugin-api-doc` (OpenAPI), `plugin-api-keys`, `plugin-mcp-server`, webhooks via workflow triggers. New: connector SDK (Phase 5). |
| **Operations plane** | Phase 1 hardened Docker; Phase 8 adds Helm/K8s, OTLP exporter plugin, Prometheus metrics, liveness/readiness endpoints, backup verification automation on `plugin-backups`. |

## Hierarchy model (Phase 2)

```
Platform (installation)
└── Tenant            → dedicated application + database (high isolation, ADR-0004)
    └── Organization  → row in platform registry (main app)
        └── Workspace → row, scopes applications and membership
            └── Application → registry row + (existing NocoBase app/sub-app)
                ├── Environment (dev/test/staging/prod) → registry rows binding app → deployment target
                └── Release / Version → registry rows + .nbdump-derived package artifacts
```

Identifiers: stable UUIDv7 `key` per row (sortable, non-guessable), plus
human slug. All rows carry owner, status, timestamps, archival flags, and are
ACL-scoped snake-per-resource; every mutation is auditable via `AuditManager`.

## Security architecture direction

- All authorization server-side through ACL middleware (already true); extend
  with tenancy scoping middleware once ADR-0004 lands.
- AuthN: keep hardened JWT stack; add rate limiting/lockout (P0), password
  policies, WebAuthn, SAML/OIDC-client/LDAP providers via `auth-manager`
  extension points.
- Audit: append-only store with hash chaining, correlation IDs from the
  logger's request context; SIEM export.
- Secrets: `plugin-environment-variables` (AES-256-CBC) remains the app-level
  vault; add external secret-manager references (env indirection already
  supported for DB SSL via `*_PATH` file references).

## Client runtime policy

1. New platform UIs (Application Hub, admin center, governance, registry
   screens) are built on the **modern client** (client-v2 + FlowEngine).
2. Never import `@nocobase/client` from client-v2 code (enforced by AGENTS.md).
3. Existing legacy pages keep working; migration tooling (legacy schema →
   FlowModel) is Phase 3 scope.
4. Avoid flow-engine APIs already marked `@deprecated`
   (`resolveJsonTemplate`, `makeResource`, `initResource`).

## Testing policy

- Unit/integration tests colocated in `__tests__`, run via `yarn test`
  (server tests sequential — AGENTS.md).
- Tenant-isolation tests are mandatory for every tenancy-touching change
  (spec §20): fixture with two tenants, assert zero cross-tenant reads via
  API, workflow, file, and search paths.
- CI baseline: `.github/workflows/ci-baseline.yml` (install, incremental
  lint, core server tests on sqlite).
