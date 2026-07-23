# Gap Analysis — Enterprise No-Code Platform Specification vs NocoBase v2.1.29

Legend: **HAVE** = exists and reusable · **PARTIAL** = exists, needs completion/hardening ·
**MISSING** = must be built · **COMMERCIAL** = exists upstream as paid plugin, absent here.

## A. Hierarchy & control plane (spec §6–7)

| Requirement | State | Notes |
|---|---|---|
| Platform / tenant / organization / workspace hierarchy | **MISSING** | Only flat "main app + demo sub-apps". Users/departments exist (`plugin-users`, `plugin-departments`) but no org/workspace model. Phase 2 target (ADR-0003). |
| Application registry with metadata, ownership, lifecycle | **MISSING** | `AppSupervisor` tracks running sub-apps only; no registry with owners/classification/health. |
| Environment registry (dev/test/staging/prod) | **MISSING** | `plugin-environment-variables` isolates variables, not environments. |
| Release & deployment management | **MISSING** | No change sets, diffs, promotion pipelines. |
| Governance policies / CoE | **MISSING** | |

## B. Data modeling (spec §8)

| Requirement | State | Notes |
|---|---|---|
| Visual entity/collection designer | **HAVE** | `plugin-data-source-main`, `plugin-graph-collection-manager` (ER diagrams). |
| Field types (~40 in spec) | **PARTIAL** | Most exist (text/number/date/select/attachment/formula/sequence/JSON/markdown/…). Missing in OSS: encrypted field (**COMMERCIAL**), signature, barcode/QR as fields, vector-embedding reference, approval status, rollup (aggregate exists as block-level). |
| Relationships incl. polymorphic, self-referencing, m2m-array | **HAVE** | Core database + `plugin-field-m2m-array`, tree collections. |
| Validation rules (required/unique/regex/conditional) | **PARTIAL** | Required/unique/defaults exist; conditional & cross-field server validation limited. |
| Schema versioning, visual diff, migration dry-run, rollback plans | **MISSING** | Umzug migrations exist with `down()`, but no schema diffing/preview tooling. |

## C. Data sources / data fabric (spec §9)

| Requirement | State | Notes |
|---|---|---|
| PostgreSQL / MySQL / MariaDB main DB | **HAVE** | Core dialects; KingbaseES extra. |
| External DB data sources (MSSQL, Oracle) | **COMMERCIAL** | `plugin-collection-fdw` (OSS) covers remote MySQL/PG tables only. |
| REST/GraphQL/OData/SOAP connectors | **MISSING/COMMERCIAL** | Outbound HTTP exists (workflow request node, custom-request action); no connector registry. |
| Connection pooling/timeouts/health | **PARTIAL** | Sequelize pool envs exist; no per-source health dashboard. |
| Credentials never in browser | **HAVE** | Server-side config; env-vars plugin encrypts secrets (AES-256-CBC). |

## D. UI builder (spec §10–12)

| Requirement | State | Notes |
|---|---|---|
| WYSIWYG page builder | **HAVE (dual)** | Legacy SchemaComponent builder is complete; modern FlowEngine builder is the strategic default but still stabilizing (`flowContext.ts` TODO density). |
| Blocks: table/form/kanban/calendar/gantt/map/charts/markdown/iframe/list/grid-card/tree | **HAVE** | Individual plugins. |
| Multi-step forms, drafts, public forms | **HAVE** | `plugin-block-multi-step-form`, `plugin-form-drafts`, `plugin-public-forms`. |
| Responsive breakpoints, visibility per breakpoint | **PARTIAL** | Mobile plugins deprecated; successor `plugin-ui-layout` absent. |
| Undo/redo, version history, comments in builder | **MISSING** | |
| Page variables/events/actions catalog | **PARTIAL** | Variables system exists (legacy + flow-engine); event/action model less uniform. |

## E. Workflow/BPM (spec §13–15)

| Requirement | State | Notes |
|---|---|---|
| Triggers: collection events, schedule, action, webhook-ish (custom action) | **HAVE** | `plugin-workflow` + trigger plugins. |
| Nodes: condition/loop/parallel/delay/SQL/JS/HTTP/aggregate/manual… | **HAVE** | ~25 node types. |
| Approval engine (multi-stage, delegation, quorum, escalation) | **COMMERCIAL** | Only `plugin-workflow-manual` human tasks in OSS. Highest-value build item (Phase 4). |
| SLA, case management, business rules engine, decision tables | **MISSING** | |
| Durable workers, retries/backoff, dead-letter | **PARTIAL** | Executions persist in DB; event queue is memory-backed by default (restart-safe replay unproven); no Redis adapter in OSS. |
| Workflow versioning | **HAVE** | Workflow revisions exist (executed versions pinned). |

## F. Identity & security (spec §18–19, §34)

| Requirement | State | Notes |
|---|---|---|
| Password auth, JWT sessions, rotation, blacklist | **HAVE** | Hardened (see audit §6 strengths). |
| MFA: SMS OTP, TOTP | **HAVE** | `plugin-verification`. WebAuthn **MISSING**. |
| SSO: SAML/LDAP/CAS/OIDC-client | **COMMERCIAL** | Only OAuth/OIDC IdP-side (`plugin-idp-oauth`). |
| SCIM, JIT provisioning, access reviews | **MISSING** | `plugin-user-data-sync` is a partial base. |
| Brute-force lockout, rate limiting | **MISSING** | Critical blocker (see 03-production-blockers.md #1). |
| Password policies | **MISSING (OSS)** | |
| RBAC + field/record scopes | **HAVE** | ABAC/ReBAC, permission simulator **MISSING**. |
| CSP/HSTS headers | **MISSING** | Only static-file sandbox CSP. |
| SSRF allowlist | **PARTIAL** | `SERVER_REQUEST_WHITELIST` exists but empty default = allow-all. |
| Immutable audit | **MISSING** | Core `AuditManager` interface only; durable logger commercial. |

## G. Multi-tenancy (spec §20)

**MISSING for production.** `plugin-multi-app-manager` is self-declared demo-only;
model = separate app+DB per sub-app inside one process, no tenant context
propagation anywhere in core (verified by grep). Production tenancy is a
Phase 2 architecture decision (ADR-0004): tenant-scoped registry + per-tenant
databases via the existing `AppSupervisor`/data-source machinery as the
high-isolation default, with automated leakage tests.

## H. ALM & governance (spec §21–22)

All **MISSING**: environments, packages/solutions, semantic diff, dependency
analysis, Git integration for app definitions, deployment pipelines, governance
center, application inventory. The `.nbdump` backup format and
`plugin-backups` provide the seed for application packaging/export.

## I. AI (spec §23)

| Requirement | State | Notes |
|---|---|---|
| AI employees with tools | **HAVE** | `plugin-ai` + `@nocobase/ai` (LangChain stack, multiple providers), `plugin-mcp-server`. |
| AI permission parity with humans | **PARTIAL** | Runs through app APIs; needs explicit verification + audit hooks. |
| Safe change-plan flow (propose → review → dev-env apply → test) | **MISSING** | Phase 7. |
| Cost limits, prompt registry, PII redaction | **MISSING** | |

## J. Observability & ops (spec §35–38)

| Requirement | State | Notes |
|---|---|---|
| Structured logs | **HAVE** | Winston, JSON in prod, rotation. |
| OTel traces/metrics | **PARTIAL** | SDK wired, console exporters only; OTLP/Prometheus exporter plugin needed. |
| Health endpoints | **PARTIAL** | Single combined `/api/__health_check`; no liveness/readiness split or dependency health. |
| Horizontal scaling | **PARTIAL** | Architected (CLUSTER_MODE/WORKER_MODE/pub-sub) but Redis-backed adapters absent in OSS. |
| Backup/restore | **HAVE** | `plugin-backups` + CLI; restore-verification automation missing. |
| K8s/Helm | **MISSING** | Only compose samples (hardened in Phase 1). |
| Pinned images, non-root, healthchecks | **PARTIAL→FIXED** | Tags pinned + healthchecks done in Phase 1; non-root open. |

## K. Localization & accessibility (spec §31)

- i18n framework: **HAVE** (`plugin-localization`, per-plugin locale files; en-US/zh-CN mandatory today).
- Arabic locale: **PARTIAL** — `locales/` carries community languages; ar coverage and first-class RTL testing **MISSING**.
- RTL: Ant Design 5 supports `direction="rtl"`; platform-level toggle and audits **MISSING**.
- WCAG 2.2 AA audits: **MISSING** (AGENTS.md mandates a11y practices for new code).

## L. Reference applications & templates (spec §29, §41)

**MISSING.** No template marketplace or installable reference apps in OSS tree
(`plugin-hello` is a dev sample). `.nbdump` + collection templates are the
building blocks.
