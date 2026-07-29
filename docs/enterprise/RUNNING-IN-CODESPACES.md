# Running the platform in GitHub Codespaces

This repo ships a dev container (`.devcontainer/`) so a Codespace comes up with
Node 22 and a PostgreSQL 16 database already wired together.

## Option A — Codespaces (recommended)

1. On GitHub, open the repository → **Code** ▸ **Codespaces** ▸
   **Create codespace on `claude/enterprise-nocode-platform-ii8hou`**.
2. Wait for the container to build. The `postCreateCommand` automatically:
   - creates a development `.env` (Postgres host `postgres`, a random `APP_KEY`),
   - runs `yarn install` (several minutes on first run).
   When it finishes, the terminal prints the next steps.
3. In the VS Code terminal:
   ```bash
   yarn nocobase install    # first time only: creates tables + the admin user
   yarn dev                 # starts client + server on port 13000
   ```
4. When port **13000** is forwarded (a toast appears, or see the **Ports**
   tab), open it in the browser.
5. Sign in with the `INIT_ROOT_*` credentials from `.env`
   (defaults: username `nocobase`, password `admin123`).
   **Change these immediately** — never expose the defaults.

To stop: `Ctrl-C` in the `yarn dev` terminal. To start again later: `yarn dev`
(run `yarn nocobase install` only once, or `yarn nocobase upgrade` after
pulling changes that alter the schema).

## Option B — any Linux/macOS machine or plain Codespace terminal

Prerequisites: Node 22, Yarn 1.x, and a reachable PostgreSQL 16 (or MySQL 8 /
MariaDB 11).

```bash
cp .env.example .env
# edit .env: set APP_KEY to a random value and point DB_* at your database
yarn install --frozen-lockfile --network-timeout 600000
yarn nocobase install     # first time only
yarn dev                  # http://localhost:13000
```

### Using SQLite instead of Postgres (quick evaluation only)

SQLite needs a driver that is not a normal dependency, and it is not supported
for production:

```bash
yarn add sqlite3 --no-save -W
# in .env: DB_DIALECT=sqlite and DB_STORAGE=storage/db/nocobase.sqlite
yarn nocobase install && yarn dev
```

## Running the test suites

Server tests must run **sequentially** and one file at a time (see `AGENTS.md`);
they use SQLite, so add the driver first:

```bash
yarn add sqlite3 --no-save -W
yarn test packages/plugins/@nocobase/plugin-platform-registry/src/server/__tests__/platform-registry.test.ts --run
yarn test packages/plugins/@nocobase/plugin-audit-trail/src/server/__tests__/audit-trail.test.ts --run
yarn test packages/plugins/@nocobase/plugin-auth/src/server/__tests__/sign-in-rate-limit.test.ts --run
yarn test packages/core/utils/src/__tests__/server-request.test.ts --run
```

## Troubleshooting

- **`yarn install` fails with ECONNRESET / a `registry.npmmirror.com` or
  `cdn.sheetjs.com` 403.** Restricted networks may block those hosts. The
  lockfile in this branch already points at `registry.npmjs.org`; if the
  `xlsx` package (hosted on `cdn.sheetjs.com`) is blocked in your network, see
  `docs/enterprise/03-production-blockers.md` (Environment note) for the
  `@e965/xlsx` mirror override.
- **`Please install sqlite3 package manually`.** You are on the SQLite dialect
  without the driver — run `yarn add sqlite3 --no-save -W`, or switch `.env` to
  Postgres.
- **Port 13000 shows "Not Found".** In `APP_ENV=production` the Node server does
  not serve static assets directly (an nginx/caddy proxy does). For Codespaces
  use `APP_ENV=development` (the default the dev container writes) and
  `yarn dev`.
- **First `yarn dev` is slow.** The client bundles on first start; subsequent
  starts are much faster.
