#!/usr/bin/env bash
# Local database for the query-count stand (G2-03): Postgres + PostgREST 14.6
# (the version prod runs), schema built the way CI's "migrations apply cleanly"
# job builds it, then every migration through scripts/migrate.mjs.
#
# Needs: Postgres 15/16 server binaries with pgvector, node, curl.
# Nothing in the repository changes; everything lives in $DB_SPEED_DIR.
set -euo pipefail

ROOT="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
WORK="${DB_SPEED_DIR:-/tmp/goo-db-speed}"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)}"
PGPORT="${DB_SPEED_PGPORT:-5544}"
REST_PORT="${DB_SPEED_REST_PORT:-3301}"
POSTGREST_VERSION="${POSTGREST_VERSION:-v14.6}"
JWT_SECRET="ci-only-jwt-secret-ci-only-jwt-secret-0000"

mkdir -p "$WORK"; chmod 777 "$WORK"
# Postgres refuses to run as root (cloud containers run as root).
as_pg() { if [ "$(id -u)" = 0 ]; then runuser -u postgres -- "$@"; else "$@"; fi; }

pkill -f "postgrest.*$WORK" 2>/dev/null || true
if [ -d "$WORK/pg" ]; then as_pg "$PGBIN/pg_ctl" -D "$WORK/pg" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$WORK/pg"; fi
as_pg "$PGBIN/initdb" -D "$WORK/pg" -U postgres -A trust >/dev/null
# log_min_duration_statement=0: every statement with its time goes to pg.log.
as_pg "$PGBIN/pg_ctl" -D "$WORK/pg" -l "$WORK/pg.log" -w \
  -o "-p $PGPORT -c listen_addresses=localhost -c unix_socket_directories=$WORK -c shared_preload_libraries=pg_stat_statements -c log_min_duration_statement=0 -c log_line_prefix='%m '" start >/dev/null

export PGHOST=localhost PGPORT PGUSER=postgres PGDATABASE=postgres
psql -v ON_ERROR_STOP=1 -q <<'SQL'
create extension if not exists pg_stat_statements;
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create role authenticator login noinherit password 'authenticator';
grant anon, authenticated, service_role to authenticator;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant all on functions to service_role;
SQL
cd "$ROOT"
for f in supabase-schema.sql supabase-migration-subscriptions.sql \
         supabase-migration-billing-events.sql supabase-migration-user-data.sql \
         supabase-migration-brand-logos.sql scripts/ci/tables-without-migration.sql; do
  psql -v ON_ERROR_STOP=1 -q -f "$f" >/dev/null
done
PGOPTIONS='-c goo.migration_baseline=skip' psql -v ON_ERROR_STOP=1 -q -f supabase/migrations/026_migration_runner.sql >/dev/null

if [ ! -x "$WORK/postgrest" ]; then
  curl -sSfL -o "$WORK/postgrest.tar.xz" \
    "https://github.com/PostgREST/postgrest/releases/download/${POSTGREST_VERSION}/postgrest-${POSTGREST_VERSION}-linux-static-x86-64.tar.xz"
  tar -xf "$WORK/postgrest.tar.xz" -C "$WORK"
fi
PGRST_DB_URI="postgres://authenticator:authenticator@localhost:$PGPORT/postgres" \
PGRST_DB_SCHEMAS=public PGRST_DB_ANON_ROLE=anon PGRST_JWT_SECRET="$JWT_SECRET" \
PGRST_SERVER_PORT="$REST_PORT" setsid nohup "$WORK/postgrest" > "$WORK/postgrest.log" 2>&1 < /dev/null &
for _ in $(seq 1 30); do curl -sf "http://localhost:$REST_PORT/" >/dev/null && break; sleep 1; done
curl -sf "http://localhost:$REST_PORT/" >/dev/null

export SUPABASE_REST_URL="http://localhost:$REST_PORT"
export SUPABASE_SERVICE_ROLE_KEY="$(JWT_SECRET=$JWT_SECRET node scripts/ci/service-role-jwt.mjs)"
node scripts/migrate.mjs --strict | tail -2
echo "$SUPABASE_SERVICE_ROLE_KEY" > "$WORK/service-role.jwt"
echo "Database ready: Postgres :$PGPORT, PostgREST :$REST_PORT"
