# Prioritized Implementation Backlog

Phases follow spec §44. A phase item is "done" only per the spec §45
definition (data model + server logic + authorization + validation + UI +
error handling + audit + i18n + tests + docs + deployment compatibility).

## Phase 1 — Audit & stabilization (this branch)

- [x] Seed repository from NocoBase v2.1.29 (repo was empty).
- [x] Repository audit + gap analysis + blockers + target architecture + ADRs 0002–0004 (`docs/enterprise/`, `docs/adr/`).
- [x] Pin all container images (node 22.22.1, postgres 16.13, mysql 8.0.43, mariadb 11.8.8, verdaccio 6.8.0, nocobase 2.1.29); remove EOL node:16/postgres:10.
- [x] Add container HEALTHCHECKs (`/api/__health_check`) and compose healthchecks + `depends_on: service_healthy`.
- [x] Remove hardcoded sample secrets; require `${VAR:?}`; least-privilege DB users; security guidance in `.env.example`.
- [x] Entrypoint `exec`s the app for correct SIGTERM handling.
- [x] Move `yarn.lock` off `registry.npmmirror.com` (3,753 entries) to `registry.npmjs.org`.
- [x] Raise Node engine floor to >=20 (Node 18 EOL).
- [x] CI baseline workflow (install, incremental lint, core server tests).
- [ ] Non-root container user (needs unprivileged-nginx rework; P1 #11).
- [ ] SBOM + third-party license inventory generation in CI.
- [ ] Decide canonical `xlsx` dependency strategy for restricted networks (see 03 §Environment note).

## Phase 2 — Platform foundations

- [ ] `plugin-platform-registry` (ADR-0003): collections + migrations + ACL + audit + en/ar i18n + tests + client-v2 admin pages. **Started on this branch: server-side scaffold.**
- [x] Auth hardening: login rate limiting + lockout (P0 #1). **Done** — per-account/per-IP throttle + lockout in `plugin-auth`, cache-counter backed, env-tunable, 9 tests.
- [ ] Auth hardening (remaining): API-key max TTL/rotation (P1 #8), password policy.
- [x] SSRF default-deny for private ranges in workflow HTTP node (P0 #2). **Done** — `SERVER_REQUEST_BLOCK_PRIVATE` opt-in in `@nocobase/utils` serverRequest, incl. DNS-rebinding; 11 tests.
- [x] Durable append-only audit logger plugin for `AuditManager` (P0 #4). **Done** — `plugin-audit-trail`: hash-chained, tamper-evident, verify + retention, 10 tests.
- [ ] Tenant manager per ADR-0004 with isolation test suite (P0 #3).
- [ ] Security headers middleware (CSP report-only, HSTS).
- [ ] SAML / OIDC-client / LDAP auth providers.

## Phase 3 — Builder modernization

- [ ] Application Hub UI (modern client) over the registry.
- [ ] Data-model designer completion (schema diff, migration preview/dry-run).
- [ ] Legacy→modern page migration tooling.
- [ ] RTL + Arabic locale as first-class (theme direction toggle, ar resources, RTL E2E).
- [ ] Accessibility audit + fixes on core pages (WCAG 2.2 AA).

## Phase 4 — Process platform

- [ ] Approval engine (multi-stage, delegation, escalation, quorum) on `plugin-workflow` + `plugin-workflow-manual`.
- [ ] SLA timers/escalation; case management plugin; business rules/decision tables.
- [ ] Workflow reliability: Redis-backed event queue adapter, retry policies with backoff, dead-letter queue, restart-survival tests.

## Phase 5 — Integration & data fabric

- [ ] Connector framework/registry plugin (auth types, operations, health, rate limits).
- [ ] OpenAPI import; inbound webhook trigger with signature verification.
- [ ] Search plugin with permission-aware indexing.

## Phase 6 — ALM & governance

- [ ] Application packages (extend `.nbdump`), semantic diff, environment promotion, release gates.
- [ ] Git integration for app definitions (deterministic serialization).
- [ ] Governance center over the registry (inventory, risk, DLP-style connector policies).

## Phase 7 — AI builder

- [ ] Safe change-plan workflow (propose → review → dev apply → test → release).
- [ ] AI governance: provider routing, cost/token limits, prompt registry, PII redaction, full audit of AI actions through ACL.

## Phase 8 — Production operations

- [ ] Helm chart + K8s manifests (probes split liveness/readiness, HPA, PDB).
- [ ] OTLP exporter + Prometheus metrics endpoint plugin; alert rule pack.
- [ ] Non-root images; image signing; container/dependency scanning.
- [ ] Backup verification automation; DR runbooks; load tests with published targets.

## Phase 9 — Templates & final validation

- [ ] 12 reference applications (CRM, ticketing, projects, employee requests, leave, procurement, assets, contracts, vendors, approval center, compliance cases, campaigns) as removable packages with sample data + tests.
- [ ] Full acceptance scenarios A–J from spec §47.
