# Production image for Coolify (G2-67). Replaces the nixpacks build: Coolify
# marks Nixpacks deprecated, and Railpack does not read nixpacks.toml, so the
# settings that file held live here instead:
#   - devDependencies are installed for `next build` (no NODE_ENV=production
#     during the install; .npmrc keeps production=false as a second guard);
#   - the V8 heap of the build is capped at 3 GB, below the builder's RAM, so
#     an out-of-memory build fails with a V8 error instead of a silent kill;
#   - install = `npm ci`, build = `npm run build`, start = `npm run start`
#     (migrations, then `next start` on $PORT, default 3000).
# CI job "docker image" builds this file and starts it against a test database.
# Details: docs/wiki/database-deploy.md.

ARG NODE_VERSION=22

FROM node:${NODE_VERSION}-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# ca-certificates: the slim image has no root certificates, and next.config.ts
# sets turbopackUseSystemTlsCerts, so without them `next build` cannot fetch
# the Google fonts. curl: Coolify runs the healthcheck (GET /api/health)
# inside the container with curl or wget, and the slim image has neither.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl \
 && rm -rf /var/lib/apt/lists/*

# ---- build ---------------------------------------------------------------
FROM base AS build

# Dependencies first, so a code-only change reuses this layer.
# .npmrc: retries with backoff for a flaky registry, devDependencies on.
COPY package.json package-lock.json .npmrc ./
RUN npm ci --no-audit --no-fund

COPY . .

# Build-time variables. Coolify passes the ones ticked "Build Variable" as
# --build-arg. NEXT_PUBLIC_* are baked into the pages; SUPABASE_* let the build
# pre-render pages from the database (without them those pages build empty and
# refill within the hour). They stay in this stage only: the final image below
# does not carry them, it gets the runtime variables from Coolify.
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_POSTHOG_KEY
ARG NEXT_PUBLIC_POSTHOG_HOST
ARG SUPABASE_URL
ARG SUPABASE_SERVICE_ROLE_KEY
# The commit, when Coolify passes it to the build ("Include Source Commit in
# Build"; off by default to keep the layer cache). Without it the running
# container still gets SOURCE_COMMIT from Coolify, which /api/health reads.
ARG SOURCE_COMMIT

# Heap cap below the builder container's RAM (measured peak ~1.9 GB).
ENV NODE_OPTIONS=--max-old-space-size=3072
RUN npm run build && rm -rf .next/cache

# ---- run -----------------------------------------------------------------
FROM base AS run

ENV NODE_ENV=production \
    PORT=3000

# The whole built app, as nixpacks shipped it: `npm run start` needs
# scripts/migrate.mjs and supabase/migrations next to .next and node_modules.
# Owned by `node` so next start can write its runtime cache under .next.
COPY --from=build --chown=node:node /app ./

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD curl -fsS "http://127.0.0.1:${PORT}/api/health" > /dev/null || exit 1

CMD ["npm", "run", "start"]
