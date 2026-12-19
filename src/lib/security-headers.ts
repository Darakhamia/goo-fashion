// Browser protection headers on every response (G2-178, docs/wiki/database-deploy.md).
// next.config.ts sends them; scripts/security-headers-check.mjs reads this same
// file to check prod and to try the policy on prod before a deploy. Keep it free
// of imports so plain `node` can load it.
//
// Enforced: no framing (X-Frame-Options and CSP frame-ancestors — /login,
// /subscribe and /goo-studio could be put inside someone else's page and
// clicked through), no MIME sniffing, the referrer cut to our origin for other
// sites, camera/microphone/location off (the site never asks for them; share
// and clipboard stay on — product and look pages use them).
//
// The full content policy is report-only for now: the browser logs what it
// would block and blocks nothing. Pages stay inline-script heavy (Next's own
// boot scripts, the theme and language scripts in app/layout.tsx), so
// 'unsafe-inline' stays until scripts carry nonces. Product photos come from
// any retailer's CDN (components/ui/Image renders them unoptimized), so images
// are allowed from any https host.

/** Clerk's sign-in host for this build: the publishable key is base64 of it. */
export function clerkFrontendHost(publishableKey: string | undefined): string | null {
  const encoded = publishableKey?.replace(/^pk_(test|live)_/, "");
  if (!encoded) return null;
  try {
    const host = atob(encoded).replace(/\$$/, "");
    return /^[a-z0-9.-]+$/i.test(host) ? host : null;
  } catch {
    return null;
  }
}

function origin(url: string | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

// process.env: NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, NEXT_PUBLIC_CLERK_PROXY_URL,
// NEXT_PUBLIC_CLERK_JS_URL and NEXT_PUBLIC_POSTHOG_HOST are read.
export type SecurityEnv = Record<string, string | undefined>;

export function contentSecurityPolicy(env: SecurityEnv): string {
  const fapi = clerkFrontendHost(env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
  const clerk = [
    "https://clerk.goo-fashion.com",
    fapi ? `https://${fapi}` : null,
    origin(env.NEXT_PUBLIC_CLERK_PROXY_URL),
    origin(env.NEXT_PUBLIC_CLERK_JS_URL),
  ];
  // posthog-js is bundled; it calls its API host and loads its add-ons from
  // the matching assets host (eu.i → eu-assets.i).
  const posthogApi = origin(env.NEXT_PUBLIC_POSTHOG_HOST) ?? "https://eu.i.posthog.com";
  const posthog = [posthogApi, posthogApi.replace(/^https:\/\/(\w+)\.i\./, "https://$1-assets.i.")];
  // Clerk's bot check on sign-up (Cloudflare Turnstile) runs in a frame.
  const turnstile = "https://challenges.cloudflare.com";
  // The visitor's country for analytics (lib/analytics/session.ts).
  const countryTrace = "https://cloudflare.com";
  const list = (...hosts: (string | null)[]) => [...new Set(hosts.filter(Boolean))].join(" ");

  return [
    "default-src 'self'",
    `script-src ${list("'self'", "'unsafe-inline'", ...clerk, turnstile, ...posthog)}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob: https:`,
    `font-src 'self' data:`,
    `connect-src ${list("'self'", ...clerk, ...posthog, countryTrace)}`,
    `frame-src ${list("'self'", turnstile, ...clerk)}`,
    `worker-src 'self' blob:`,
    `media-src 'self' blob: https:`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    // No frame-ancestors here: a report-only policy ignores it and the browser
    // logs a warning on every page. The enforced header below carries it.
  ].join("; ");
}

export function securityHeaders(env: SecurityEnv): { key: string; value: string }[] {
  return [
    { key: "X-Frame-Options", value: "DENY" },
    // Report-only ignores frame-ancestors, so it is enforced on its own here.
    { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
    { key: "Content-Security-Policy-Report-Only", value: contentSecurityPolicy(env) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ];
}
