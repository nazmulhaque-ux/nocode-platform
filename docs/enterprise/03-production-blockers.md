# Critical Production Blockers

Ordered by risk. "Fixed" items were resolved in Phase 1 on this branch; the
rest are scheduled in `05-implementation-backlog.md`.

## P0 — must fix before any production exposure

1. **No login rate limiting / account lockout.** **RESOLVED.** `plugin-auth`
   now throttles failed sign-ins per account and per client IP and locks out
   brute-force attempts (HTTP 429 + Retry-After), backed by a cache counter
   that shares state across instances when Redis is configured. Env-tunable
   via `AUTH_SIGNIN_*`; 9 tests.
2. **SSRF-by-default in workflow HTTP node.** **MITIGATED.** The shared
   `serverRequest` utility (used by the workflow HTTP node) already validated
   schemes, honored `SERVER_REQUEST_WHITELIST`, checked every redirect hop and
   warned on private/metadata targets. Added `SERVER_REQUEST_BLOCK_PRIVATE`
   opt-in default-deny mode that hard-blocks loopback/private/link-local/
   metadata targets and DNS-rebinding (public host → private address) without
   requiring a full allowlist; whitelist entries still take precedence. Off by
   default for backward compatibility, strongly recommended in production; 11
   tests. Remaining: consider flipping the default to on in a future major.
3. **Multi-tenancy demo plugin must not be used as a tenancy boundary.**
   `plugin-multi-app-manager` states this itself. Any multi-tenant offering
   before the Phase 2 tenancy model ships is unsafe.
4. **No durable audit trail.** **RESOLVED.** New `plugin-audit-trail`
   implements a durable `AuditLogger` for the core `AuditManager`: append-only,
   SHA-256 hash-chained records (deletion/reorder/modification detectable),
   lock-serialized appends (multi-instance safe with a Redis lock adapter),
   ORM-level append-only enforcement, read-only ACL, `verify()` chain check and
   `pruneOlderThan()` retention. Registered in the preset (does not override an
   existing commercial logger). 10 tests incl. direct-DB tamper and deletion
   detection.
5. **EOL / floating container images & hardcoded sample secrets.** **Fixed**:
   Node 16→22.22.1 pinned, postgres:10→16.13, mysql/mariadb/nocobase images
   pinned, `${VAR:?}` required secrets, healthchecks added, least-privilege DB
   user, lockfile moved off regional mirror.

## P1 — required for the enterprise feature promise

6. **Approval engine absent** (commercial upstream). Build on
   `plugin-workflow` + `plugin-workflow-manual` (Phase 4).
7. **No enterprise SSO** (SAML/LDAP/OIDC-client) in OSS. Build providers on
   the pluggable `auth-manager` (Phase 2/3).
8. **Non-expiring API keys bypass session policy.** Enforce max TTL +
   rotation + last-used tracking (Phase 2).
9. **Event queue/lock/pub-sub default to in-memory.** Multi-node deployments
   silently lose cross-instance consistency; workflows queued in memory are
   lost on restart. Ship Redis adapters (Phase 8) and refuse
   `CLUSTER_MODE`/multi-replica start without a distributed adapter.
10. **Observability exporters missing.** Console-only OTel; add OTLP exporter
    plugin + Prometheus metrics endpoint + liveness/readiness split (Phase 8).
11. **Containers run as root.** Requires unprivileged-nginx image rework;
    planned, must not break existing volume permissions (Phase 8).

## P2 — enterprise hardening

12. Global security headers (CSP/HSTS) with report-only rollout.
13. Bearer token accepted via query string — deprecate behind a flag.
14. Password policy engine; WebAuthn.
15. Permission simulator; access reviews.
16. `unsafeInjection` SQL mode — gate behind an instance-level env flag.
17. RTL/Arabic first-class support and WCAG 2.2 AA audit of core pages.
18. SBOM + dependency/secret scanning in CI; image signing.

## Environment note (verified during Phase 1)

Installing dependencies in restricted networks fails on one package:
`xlsx@0.20.3` resolves to `https://cdn.sheetjs.com` (the only non-npmjs URL in
`yarn.lock`). Mirror `@e965/xlsx@0.20.3` on npmjs is a working override for
air-gapped/proxied environments; decide in Phase 2 whether to adopt it as the
canonical dependency (supply-chain review required).
