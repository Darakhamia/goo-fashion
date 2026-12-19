import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import type { NextRequest, NextFetchEvent } from "next/server";
import { removedProductAnswer } from "@/lib/server/removed-products";

const ADMIN_PATH = "/goo-studio";

const isProtectedRoute = createRouteMatcher([
  "/profile(.*)",
  "/saved(.*)",
]);

const clerk = clerkMiddleware(async (auth, req: NextRequest) => {
  const { pathname } = req.nextUrl;

  // Block direct /admin access — redirect to home silently
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return NextResponse.redirect(new URL("/", req.url));
  }

  // Protect the secret admin panel — must be logged in AND be an admin
  if (pathname === ADMIN_PATH || pathname.startsWith(ADMIN_PATH + "/")) {
    const { userId, sessionClaims } = await auth();

    if (!userId) {
      // A path, as for Saved and Profile below: behind the reverse proxy
      // `req.url` carries the server's own address (https://0.0.0.0:3000),
      // which leaked into the link and led nowhere after sign-in (G2-179).
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("redirect_url", req.nextUrl.pathname + req.nextUrl.search);
      return NextResponse.redirect(loginUrl);
    }

    const adminIds = (process.env.ADMIN_USER_IDS ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const isAdminById = adminIds.includes(userId);

    const meta = (
      sessionClaims?.metadata ?? sessionClaims?.publicMetadata
    ) as { isAdmin?: boolean } | undefined;
    const isAdminByMeta = meta?.isAdmin === true;

    if (!isAdminById && !isAdminByMeta) {
      return NextResponse.redirect(new URL("/", req.url));
    }
  }

  // A guest on Saved or Profile goes to our own /login, not to Clerk's hosted
  // sign-in on another domain (G2-80). The same answer serves the router's
  // prefetch of these links: a redirect within the site, so the browser no
  // longer logs a CORS error for every page that shows them. The return
  // address is a path, so the server's internal host never leaks into it.
  if (isProtectedRoute(req)) {
    const { userId } = await auth();
    if (!userId) {
      // `_rsc` is the router's cache key on a prefetch, not part of the page.
      const back = new URLSearchParams(req.nextUrl.search);
      back.delete("_rsc");
      const query = back.toString();
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("redirect_url", req.nextUrl.pathname + (query ? `?${query}` : ""));
      return NextResponse.redirect(loginUrl);
    }
  }
});

/**
 * Canonical host enforcement runs *before* Clerk: permanently (301) redirect
 * www → bare apex domain so the site isn't served as a duplicate on both hosts.
 * Canonical tags, robots Host, and sitemap loc all use the non-www origin.
 * Kept outside clerkMiddleware so it doesn't depend on Clerk being configured.
 */
export default async function proxy(req: NextRequest, event: NextFetchEvent) {
  const host = req.headers.get("host") ?? "";
  if (host.startsWith("www.")) {
    // Build the URL from scratch: behind the reverse proxy req.nextUrl carries the
    // internal port (e.g. :3000), which would leak into the redirect Location.
    const url = new URL(req.nextUrl.pathname + req.nextUrl.search, `https://${host.slice(4)}`);
    // 308 (not 301): preserves the HTTP method and body. A 301 turns a POST
    // into a bodyless GET, which would silently drop API writes (e.g. saving a
    // look) submitted from the www host.
    return NextResponse.redirect(url, 308);
  }
  const removed = await removedProductResponse(req);
  if (removed) return removed;
  return clerk(req, event);
}

/** The site's public address, as lib/seo.ts reads it (not imported: it pulls in far more). */
const SITE_ORIGIN = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://goo-fashion.com").replace(/\/$/, "");

/** /product/<id>, one segment, optional trailing slash. */
const PRODUCT_PATH = /^\/product\/([^/]+)\/?$/;

/**
 * A removed product's address (G2-72): 301 to the product it was merged into,
 * its brand or its category page, or 410 when nothing is left. Any other
 * address — a live product included — gets `null` and goes on as before.
 */
async function removedProductResponse(req: NextRequest): Promise<NextResponse | null> {
  if (req.method !== "GET" && req.method !== "HEAD") return null;
  const match = PRODUCT_PATH.exec(req.nextUrl.pathname);
  if (!match) return null;
  let id: string;
  try {
    id = decodeURIComponent(match[1]);
  } catch {
    return null;
  }
  const answer = await removedProductAnswer(id);
  if (answer === undefined) return null;
  if (answer) {
    // Built on the site's own address, never on a request header: a forged
    // X-Forwarded-Host must not turn this into a redirect to another site.
    // The query (utm and the like) goes along.
    const target = new URL(answer.location, SITE_ORIGIN);
    target.search = req.nextUrl.search;
    const res = NextResponse.redirect(target, 301);
    // A 301 is otherwise kept by browsers and CDNs for good; a day lets a
    // product that comes back, or a changed target, take over.
    res.headers.set("Cache-Control", "public, max-age=86400");
    return res;
  }
  // 410 with the site's own "not found" page, so the visitor sees what a 404
  // showed them before; only the status tells crawlers it is for good.
  // (A rewrite cannot carry the status: the page's own 404 wins.)
  return new NextResponse(req.method === "HEAD" ? null : await notFoundHtml(req), {
    status: 410,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "X-Robots-Tag": "noindex",
    },
  });
}

/** The site's "not found" page as HTML, read from this server and kept a while. */
let notFoundPage: { html: string; at: number } | null = null;
const NOT_FOUND_FRESH_MS = 10 * 60_000;

async function notFoundHtml(req: NextRequest): Promise<string> {
  if (notFoundPage && Date.now() - notFoundPage.at < NOT_FOUND_FRESH_MS) return notFoundPage.html;
  try {
    // An address no route answers renders app/not-found.tsx. Asked of this
    // server itself (package.json's start binds 0.0.0.0:$PORT), so the
    // request never leaves the machine.
    const self = `http://127.0.0.1:${process.env.PORT || req.nextUrl.port || 3000}`;
    const res = await fetch(new URL("/product/__removed__/__", self), {
      signal: AbortSignal.timeout(3_000),
    });
    const html = await res.text();
    if (res.status === 404 && html.includes("</html>")) {
      notFoundPage = { html, at: Date.now() };
      return html;
    }
  } catch {
    // Fall through to the plain page.
  }
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Not found — GOO</title><meta name="robots" content="noindex"></head><body><p>This piece is no longer available.</p><p><a href="/browse">Browse the catalogue</a></p></body></html>';
}

export const config = {
  matcher: [
    // Skip Next.js internals and static files
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
