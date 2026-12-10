import type { NextConfig } from "next";
import { brandRedirects } from "./src/lib/brand-merges";
import { execSync } from "node:child_process";

// The commit this build is made from, for /api/health and the dashboard's
// "stuck deploy" row (G2-75, lib/server/build-info.ts). Coolify's own
// SOURCE_COMMIT in the running container wins over it; this one is for builds
// that have git or GITHUB_SHA and no Coolify (CI, a local build).
function buildCommit(): string {
  const given = process.env.SOURCE_COMMIT || process.env.GITHUB_SHA;
  if (given && given !== "unknown") return given;
  try {
    return execSync("git rev-parse HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return ""; // the Docker build has no .git (.dockerignore)
  }
}

const nextConfig: NextConfig = {
  // GOO_BUILD_DATE: the day the build ran (UTC), for the version stamp in the
  // footer (G2-100) — it used to print the visitor's today.
  env: { GOO_BUILD_COMMIT: buildCommit(), GOO_BUILD_DATE: new Date().toISOString().slice(0, 10) },
  experimental: {
    turbopackUseSystemTlsCerts: true,
  },
  // The card export draws its type with these font files at request time, by a
  // path it builds at runtime — which the bundle tracer cannot see, so it would
  // deploy the route without them and render cards with no text at all.
  outputFileTracingIncludes: {
    "/api/admin/export-images": ["./src/assets/fonts/**"],
    // The schema check compares the migration files this build carries with the
    // ones the database has applied (lib/server/schema-check.ts), by directory.
    "/api/admin/schema-check": ["./supabase/migrations/**"],
    "/api/admin/stats": ["./supabase/migrations/**"],
    // "Apply now" runs the deploy's own script, which reads the same folder.
    "/api/admin/migrations": ["./scripts/migrate.mjs", "./supabase/migrations/**"],
  },
  // HSTS: browsers that have seen the site once go straight to https instead of
  // through the reverse proxy's http → https redirect. Apex only — no
  // includeSubDomains or preload until every subdomain is known to serve https.
  // Browsers ignore it on plain-http responses, so
  // a local `next start` is unaffected.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "Strict-Transport-Security", value: "max-age=31536000" }],
      },
    ];
  },
  // The CSV import page used to live at /goo-studio/brightdata, although it
  // never talked to BrightData. Keep old bookmarks working.
  async redirects() {
    return [
      { source: "/goo-studio/brightdata", destination: "/goo-studio/import", permanent: true },
      // A brand merged into another (G2-77): its old page sends visitors and
      // search engines to the brand's with a 301.
      ...brandRedirects(),
    ];
  },
  // The sitemap index lives at /sitemap-index.xml: a route at /sitemap.xml
  // clashes with the parts app/sitemap.ts serves under /sitemap/ (G2-70).
  // robots.txt and Search Console keep the address they know.
  async rewrites() {
    return [{ source: "/sitemap.xml", destination: "/sitemap-index.xml" }];
  },
  images: {
    // Only hosts we own reach the optimizer. Admins can still paste any product
    // image URL: partner CDNs are rendered `unoptimized` (see
    // components/ui/Image), so they never need a pattern here.
    //
    // This used to be `hostname: "**"`, which had two costs. Retailer CDNs
    // rate-limit the optimizer's server-side fetch and answered 429, so catalog
    // photos rendered as alt text; and `/_next/image?url=<anything>` was an open
    // proxy anyone could bill to our image-optimization quota.
    //
    // Keep in sync with OWN_IMAGE_HOSTNAME in src/lib/image.ts.
    remotePatterns: [
      // Supabase Storage: product mirrors, generated outfits, brand logos —
      // self-hosted since the move, hosted Supabase before it.
      { protocol: "https", hostname: "supabase.goo-fashion.com" },
      { protocol: "https", hostname: "*.supabase.co" },
      // Replicate output, before generate-outfit persists it to Storage.
      { protocol: "https", hostname: "replicate.delivery" },
      { protocol: "https", hostname: "**.replicate.delivery" },
    ],
  },
};

export default nextConfig;
