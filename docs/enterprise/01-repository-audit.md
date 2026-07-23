# Repository Audit — NocoBase v2.1.29 Baseline

Status: verified against source at tag `v2.1.29` (commit `7d404fdf`), 2026-07-23.
This document records what exists, what is incomplete, what is deprecated, and
what is unsafe to rely on in production. File paths are given so every claim
can be re-verified in code.

## 1. Repository shape

- Yarn 1 workspaces + Lerna-style monorepo, all packages versioned in lockstep at `2.1.29`.
- `packages/core/*` — 27 core packages (kernel, ORM, clients, CLI, test harness).
- `packages/plugins/@nocobase/*` — 108 plugins; `packages/presets/nocobase` bundles 98 of them.
- Dual license: repo root AGPL-3.0 (`LICENSE.txt`) + Apache-2.0 for core packages (`LICENSE-APACHE.txt`); source headers reference a NocoBase Commercial License. See §9.
- Engineering conventions live in `AGENTS.md` (plugin layout, dual-runtime import rules, migration rules, sequential server tests, i18n rules).

## 2. Core architecture (reusable, mature)

| Area | State | Evidence |
|---|---|---|
| Application kernel | Mature. Koa-based `Application` with full lifecycle (`load/start/stop/destroy/install/upgrade`), plugin manager with DB-backed registry and dependency ordering | `packages/core/server/src/application.ts`, `plugin-manager/` |
| Plugin lifecycle | Mature. Hooks: `afterAdd`, `beforeLoad`, `load`, `install`, `upgrade`, enable/disable/remove, sync messages, `loadMigrations`, `loadCollections`, `loadAI` | `packages/core/server/src/plugin.ts:119-214` |
| ORM / database | Mature. Sequelize 6 abstraction; dialects: postgres ≥10, mysql ≥8.0.17, mariadb ≥10.9, sqlite 3 (dev only); repositories, relations, inheritance, views, SQL collections | `packages/core/database/src/database.ts`, `dialects/` |
| Migrations | Mature. Umzug + SequelizeStorage; three phases (`beforeLoad`, `afterSync`, `afterLoad`); `up()`/`down()` rollback; version-gated via semver; additive schema auto-sync on upgrade | `packages/core/database/src/migration.ts`, `server/src/migration.ts`, `server/src/commands/migrator.ts` |
| Resource/action API | Mature but carries deprecated API surface (12 `@deprecated` markers) | `packages/core/resourcer/src/` |
| ACL | Mature RBAC engine; strategies, per-resource grants, field-level and filter-scoped record-level permissions; server-side middleware enforcement | `packages/core/acl/src/acl.ts`, `plugin-acl/src/server/` |
| Auth | Mature JWT auth with token rotation, JTI tracking, blacklist, sliding sessions; scrypt password hashing; hardened JWT-secret generation | `packages/core/auth/src/`, `plugin-auth/src/server/token-controller.ts` |
| Data-source manager | Mature abstraction for multiple data sources | `packages/core/data-source-manager/` |
| Workflow engine | Mature core (collection + schedule triggers, 9 core instructions) + 20 node/trigger add-on plugins | `plugin-workflow/src/server/`, `plugin-workflow-*` |
| Caching | Mature. cache-manager v5, memory default, Redis via `CACHE_REDIS_URL`; bloom filter + counters | `packages/core/cache/`, `packages/core/app/src/config/cache.ts` |
| Test harness | Mature. `MockServer`, mock clusters, per-run isolated test databases, Playwright E2E utils | `packages/core/test/` |
| Backup | Two generations: `plugin-backups` (current, scheduled) and `plugin-backup-restore` (deprecated); `.nbdump` archives; `nb backup` CLI | `plugin-backups/`, `plugin-backup-restore/`, `packages/core/cli/src/commands/backup/` |

## 3. Dual client runtimes (transition in progress)

- **Legacy client** `@nocobase/client` (1,507 source files): Formily/`SchemaComponent`. Still the incumbent; referenced by 130 package.json files.
- **Modern client** `@nocobase/client-v2` (584 files) + `@nocobase/flow-engine` (~44k LOC): FlowEngine/FlowModel. Adopted by 65+ plugins; strategic default for new work.
- Import direction is one-way (v1 may import v2; never the reverse). `client-v2/src/flow-compat/` is the sanctioned bridge.
- **Maturity caveat:** `flow-engine/src/flowContext.ts` is 4,771 lines with 18 TODOs and 5 `@deprecated` markers, including a comment flagging a known routing-mode bug — the modern context API is still stabilizing.
- Two CLI generations: `@nocobase/cli` (modern `nb`, oclif) and `@nocobase/cli-v1` (`nocobase-v1`) — root scripts still run the legacy CLI.

## 4. Deprecated / demo-only / overlapping capabilities

| Capability | Status | Replacement |
|---|---|---|
| `plugin-multi-app-manager` | **Deprecated; explicitly "testing and demo environments only. Do not use it in production."** | Production tenancy must be built (see ADR-0004) |
| `plugin-audit-logs` | Deprecated, not bundled | Core `AuditManager` interface exists (`packages/core/server/src/audit-manager/`) but **no durable OSS logger implementation** |
| `plugin-backup-restore` | Deprecated | `plugin-backups` |
| `plugin-mobile` + `plugin-mobile-client` | Both deprecated; the referenced successor (`plugin-ui-layout`) is **not present in this tree** | Mobile strategy required |
| `plugin-charts` | Deprecated | `plugin-data-visualization` (+ echarts) |
| `plugin-block-template` | Deprecated | `plugin-ui-templates` |
| `plugin-notifications` | Legacy, not bundled | `plugin-notification-manager` stack |
| `plugin-hello`, `plugin-mock-collections`, `plugin-workflow-test`, `plugin-locale-tester` | Dev/demo utilities | keep out of production presets |

## 5. Commercial-only capabilities absent from this tree

These are referenced by the ecosystem but **not present** in the open-source
repository; the enterprise platform must implement or license them:

- **Approval workflows** (`plugin-workflow-approval`) — only `plugin-workflow-manual` (human todo tasks) exists in OSS.
- **Enterprise SSO providers**: SAML, OIDC client, LDAP/AD, CAS (only generic OAuth/OIDC IdP `plugin-idp-oauth` and SMS auth are OSS).
- **Production multi-tenancy** plugins.
- **New audit-log plugin** (durable storage + UI for core `AuditManager`).
- **Field encryption plugin** (`plugin-field-encryption` referenced from `plugin-data-source-main/src/server/modeling/constants.ts` but absent).
- Additional storage engines and notification channels (SMS/WhatsApp/webhook).
- Distributed adapters (Redis-backed queue/lock/pub-sub) — core interfaces exist (`event-queue.ts`, `lock-manager.ts`, `pub-sub-manager/`) but only memory/local adapters ship.
- OpenTelemetry exporters — only console exporters ship (`packages/core/telemetry/src/{trace,metric}.ts`); OTLP/Prometheus must be registered by a plugin.

## 6. Security weaknesses (verified)

Ranked highest-first. Full detail in `02-gap-analysis.md` §Security.

1. **No login rate limiting or account lockout** — password guessing is unthrottled server-side (`plugin-auth`, grep confirms no throttle/lockout).
2. **No SSRF guard in workflow HTTP node** when `SERVER_REQUEST_WHITELIST` is unset (default) — `plugin-workflow-request/src/server/RequestInstruction.ts` uses raw axios; internal networks and cloud metadata reachable by workflow authors.
3. **API keys may never expire and bypass session policy** — `'never'` allowed (`plugin-api-keys/src/client-v2/pages/ExpiresField.tsx`); non-temp tokens skip rotation/renewal limits (`packages/core/auth/src/base/auth.ts`).
4. **Audit records are mutable** — plain DB tables, no append-only/tamper evidence; no durable OSS audit logger at all.
5. **Bearer token accepted from query string** (`packages/core/server/src/helper.ts:113`) — URL/log leakage risk.
6. **No global security headers** — no CSP/HSTS/helmet (only `Content-Security-Policy: sandbox` on static files).
7. **`unsafeInjection` opt-in on SQL workflow node** (`plugin-workflow-sql/src/server/SQLInstruction.ts`) — explicit injection mode; admin-gated but dangerous.
8. **`UNSAFE_USE_DEFAULT_JWT_SECRET` escape hatch** (`auth-manager.ts`).
9. **Weak dev defaults**: `APP_KEY=test-key`, `DB_PASSWORD=nocobase`, `INIT_ROOT_PASSWORD=admin123` (`.env.example`); a literal encryption key was committed in `.env.test.example`.
10. **No password policy** (complexity/history/expiry) and **no WebAuthn** in OSS.

Strengths worth preserving: scrypt password hashing; hardened JWT secret
generation (rejects known-weak values, random 32-byte secret, 0600 file);
token rotation + blacklist; magic-byte upload validation with active-content
blocklist (`plugin-file-manager/src/server/actions/attachments.ts`); SES
compartment formula sandbox (no vm2); QuickJS-WASM default for workflow JS.

## 7. Scalability and operations

- Horizontal scaling is **architected but not enabled by default**: `CLUSTER_MODE` (pm2 -i), `WORKER_MODE` (master/worker/topic split, `packages/core/server/src/worker-mode.ts`), snowflake worker IDs, pub-sub sync-message manager. Defaults are single-node: memory cache, memory event queue, local lock, no pub-sub adapter. Redis client support exists (`redis-connection-manager.ts`) but distributed adapters are not in this tree.
- Graceful shutdown exists (SIGTERM/SIGINT → `app.destroy()`, queue drain) — `packages/core/server/src/gateway/index.ts:140-199`.
- Single health endpoint `/api/__health_check` (readiness+liveness combined) — `gateway/index.ts:595`. No `/livez`/`/readyz` split, no metrics endpoint.
- Telemetry off by default (`TELEMETRY_ENABLED=on` required), console exporters only.
- Server tests must run sequentially (AGENTS.md); per-run isolated databases via `test-db-creator/distributor`.

## 8. Deployment weaknesses found (fixed in Phase 1 where noted)

| Finding | Severity | Status |
|---|---|---|
| Dev compose ran the app on `node:16-stretch-slim` (EOL runtime on EOL OS) | High | **Fixed** — pinned `node:22.22.1-bookworm-slim` |
| Floating image tags: `postgres:latest`, `mysql:8`/`mysql:latest`, `mariadb:latest`, `nocobase/nocobase:latest`, `node:22-*` | High | **Fixed** — all pinned to exact versions |
| Production sample used `postgres:10` (EOL 2022) | High | **Fixed** — `postgres:16.13` + volume-migration warning |
| Hardcoded sample secrets (`APP_KEY=your-secret-key`, `DB_PASSWORD=nocobase`, app connecting as MySQL root) | High | **Fixed** — required env refs (`${VAR:?}`), least-privilege DB user |
| No container `HEALTHCHECK` anywhere | Medium | **Fixed** — probes `/api/__health_check` |
| Entrypoint did not `exec` the app (weak PID-1 signal path) | Medium | **Fixed** — `exec yarn start --quickstart` when no args |
| Containers run as root (nginx + app) | Medium | **Open** — needs an unprivileged-nginx image rework; tracked in backlog |
| No digest pinning (`@sha256`) | Low | Open — version tags pinned; digests recommended for regulated environments |
| `yarn.lock` resolved 3,753 packages against `registry.npmmirror.com` (regional mirror) | Medium | **Fixed** — rewritten to `registry.npmjs.org` |
| `engines.node >=18` (Node 18 EOL since 2025) while images use Node 22 | Low | **Fixed** — floor raised to `>=20` |
| kingbase dev container runs `privileged: true` | Low | Documented (vendor image requirement; dev harness only) |

## 9. Licensing

- Root: AGPL-3.0 (`LICENSE.txt`); core packages Apache-2.0 (`LICENSE-APACHE.txt`); file headers cite dual AGPL/NocoBase Commercial License.
- **Obligation:** derivative works of the AGPL parts that are offered as a network service must offer source to users (AGPL §13). Any closed commercial modules must be structured as separate works and reviewed by qualified counsel. Do not remove copyright headers; `scripts/addLicense.js` enforces headers on commit.
- Third-party inventory and SBOM generation are backlog items (Phase 1 continuation).

## 10. Breaking-change and upgrade risks

- UI schemas of existing apps live in `plugin-ui-schema-storage` collections; any builder rework must migrate, not replace.
- Migration framework auto-syncs additive schema changes; destructive changes need hand-written `down()` paths.
- flow-engine API instability (deprecated context APIs) means new modern-client code should avoid the flagged deprecated surfaces (`resolveJsonTemplate`, `makeResource`, `initResource`).
- Existing pro-plugin hooks (`plugin-license`, commercial plugin registry envs) must be left intact for users who hold licenses.
