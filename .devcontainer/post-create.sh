#!/usr/bin/env bash
# Runs once after the dev container is created (Codespaces postCreateCommand).
# Prepares a development .env and installs workspace dependencies.
set -euo pipefail

cd "$(dirname "$0")/.."

if [ ! -f .env ]; then
  echo "Creating development .env from .env.example ..."
  cp .env.example .env
  # Point the app at the postgres service and give it a real (dev) APP_KEY.
  APP_KEY="$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")"
  {
    echo ""
    echo "# --- dev container overrides (appended by .devcontainer/post-create.sh) ---"
    echo "APP_ENV=development"
    echo "APP_KEY=${APP_KEY}"
    echo "DB_DIALECT=postgres"
    echo "DB_HOST=postgres"
    echo "DB_PORT=5432"
    echo "DB_DATABASE=nocobase"
    echo "DB_USER=nocobase"
    echo "DB_PASSWORD=nocobase"
  } >> .env
fi

echo "Installing dependencies (this can take several minutes on first run) ..."
yarn install --frozen-lockfile --network-timeout 600000

cat <<'EOF'

Dependencies installed.

Next steps (run in the VS Code terminal):
  yarn nocobase install     # create tables + the initial admin user (first time only)
  yarn dev                  # start the app on port 13000

Then open the forwarded port 13000. Sign in with the INIT_ROOT_* credentials
from your .env (defaults: username "nocobase" / password "admin123" — change
these before exposing the app to anyone).
EOF
