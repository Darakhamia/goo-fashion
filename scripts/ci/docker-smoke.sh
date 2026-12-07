#!/usr/bin/env bash
# Starts the production image (Dockerfile) the way Coolify does and checks it
# (G2-67): the deploy's migrations run from inside the container against a
# test database, the site answers, and curl is there for Coolify's healthcheck.
#
# Needs a running PostgREST over an empty database with migration 026, as the
# "migrations apply cleanly" CI job sets up. Used by CI job "docker image".
#
#   IMAGE=goo:ci SUPABASE_REST_URL=http://localhost:3001 \
#   SUPABASE_SERVICE_ROLE_KEY=... bash scripts/ci/docker-smoke.sh
#
# The container runs on the host network so it reaches PostgREST on localhost.
# Clerk's middleware answers every request, /api/health too, and throws without
# keys: the image is built with a dummy NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY (which
# also proves build variables reach `next build`) and runs with a dummy secret.
set -euo pipefail

IMAGE="${IMAGE:-goo:ci}"
NAME="${NAME:-goo-smoke}"
PORT="${PORT:-3100}"
: "${SUPABASE_REST_URL:?}" "${SUPABASE_SERVICE_ROLE_KEY:?}"

fail() { echo "docker-smoke: $*" >&2; echo "--- container log ---" >&2; docker logs "$NAME" >&2 || true; exit 1; }

docker rm -f "$NAME" > /dev/null 2>&1 || true
docker run -d --name "$NAME" --network host \
  -e PORT="$PORT" \
  -e SUPABASE_REST_URL="$SUPABASE_REST_URL" \
  -e SUPABASE_SERVICE_ROLE_KEY="$SUPABASE_SERVICE_ROLE_KEY" \
  -e CLERK_SECRET_KEY="${CLERK_SECRET_KEY:-sk_test_ci_dummy}" \
  "$IMAGE" > /dev/null

# 1. The site answers. /api/health needs no database or keys.
up=""
for _ in $(seq 1 90); do
  if curl -fsS "http://127.0.0.1:$PORT/api/health" 2> /dev/null | grep -q '"ok"'; then up=1; break; fi
  [ "$(docker inspect -f '{{.State.Running}}' "$NAME")" = "true" ] || fail "the container stopped"
  sleep 1
done
[ -n "$up" ] || fail "/api/health did not answer within 90 s"
echo "docker-smoke: /api/health answers 200"

# 2. The migrations ran before the start, from the files inside the image.
log="$(docker logs "$NAME" 2>&1)"
grep -q '^\[migrate\]' <<< "$log" || fail "no [migrate] lines: npm run start did not run scripts/migrate.mjs"
if grep -qiE '^\[migrate\].*(fail|error|could not)' <<< "$log"; then fail "migrate reported a problem"; fi
files=$(ls supabase/migrations | grep -cE '^[0-9]{3}_[a-z0-9_]+\.sql$')
second="$(docker exec "$NAME" node scripts/migrate.mjs --strict 2>&1)" || { echo "$second" >&2; fail "a second migrate run failed"; }
grep -q "up to date" <<< "$second" || { echo "$second" >&2; fail "migrations left after the start"; }
echo "docker-smoke: migrations applied on start ($files files), a second run finds nothing to do"

# 3. Coolify's healthcheck runs curl inside the container.
docker exec "$NAME" curl -fsS "http://127.0.0.1:$PORT/api/health" > /dev/null || fail "curl inside the image failed"
echo "docker-smoke: curl inside the image reaches /api/health"

# 4. Not running as root.
[ "$(docker exec "$NAME" id -u)" != "0" ] || fail "the site runs as root"

docker rm -f "$NAME" > /dev/null
echo "docker-smoke: ok"
