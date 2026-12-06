#!/usr/bin/env bash
# Starts the real site and admin against the local database (setup-db.sh), with
# the logging proxy in between (G2-03). Reuses the admin stand's throwaway copy
# (client Clerk stub, open proxy.ts), adds a server Clerk stub, builds and runs
# `next start` on :3300 — a production build, so timings are not dev-mode ones.
# Nothing in the repository changes.
set -euo pipefail

ROOT="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
WORK="${DB_SPEED_DIR:-/tmp/goo-db-speed}"
PORT="${DB_SPEED_PORT:-3300}"
PROXY_PORT="${DB_SPEED_PROXY_PORT:-3302}"
HERE="$ROOT/scripts/db-speed"

[ -f "$WORK/service-role.jwt" ] || { echo "run setup-db.sh first"; exit 1; }

# The copy, its dependencies and the client stub. Its dev server is not wanted.
ADMIN_SCREENS_DIR="$WORK" ADMIN_SCREENS_PORT=3399 bash "$ROOT/scripts/admin-screens/setup.sh" >/dev/null
pkill -f "next dev -p 3399" 2>/dev/null || true
pkill -f "next start -p $PORT" 2>/dev/null || true
pkill -f "db-speed/proxy.mjs" 2>/dev/null || true
APP="$WORK/app"

cp "$HERE/clerk-server-stub.ts" "$APP/src/harness/clerk-server-stub.ts"
python3 - "$APP/next.config.ts" <<'PY'
import sys
p = sys.argv[1]
s = open(p).read()
old = '"@clerk/nextjs": "./src/harness/clerk-stub.tsx"'
assert old in s, "admin-screens/setup.sh changed its alias: update db-speed/setup-app.sh"
s = s.replace(old, '"@clerk/nextjs/server": "./src/harness/clerk-server-stub.ts", ' + old, 1)
open(p, "w").write(s)
PY

DB_SPEED_PROXY_PORT="$PROXY_PORT" setsid nohup node "$HERE/proxy.mjs" > "$WORK/proxy.log" 2>&1 < /dev/null &

export SUPABASE_URL="http://localhost:$PROXY_PORT"
export SUPABASE_SERVICE_ROLE_KEY="$(cat "$WORK/service-role.jwt")"
export ADMIN_USER_IDS="user_harness_admin" SUPER_ADMIN_USER_ID="user_harness_admin"
export NEXT_PUBLIC_SITE_URL="http://localhost:$PORT" NEXT_TELEMETRY_DISABLED=1
cd "$APP"
npx next build > "$WORK/build.log" 2>&1 || { tail -30 "$WORK/build.log"; exit 1; }
setsid nohup npx next start -p "$PORT" > "$WORK/start.log" 2>&1 < /dev/null &
for _ in $(seq 1 60); do curl -sf -o /dev/null "http://localhost:$PORT/api/health" && break; sleep 1; done
echo "Ready on http://localhost:$PORT (database log: http://localhost:$PROXY_PORT/__log)"
