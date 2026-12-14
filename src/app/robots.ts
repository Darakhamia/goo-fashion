import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

/**
 * Disallow only what a crawler should never fetch. Pages that merely shouldn't
 * be indexed — /builder, /cart, /subscribe, /login, /register — carry
 * `noindex` instead and stay crawlable: a page blocked here can still be
 * indexed from links to it, because the crawler never gets to read its
 * noindex (G2-167: products link to `/builder?top=…`).
 *
 * /saved and /profile have no page a signed-out visitor can read: the proxy
 * sends one to the sign-in host, so there is no noindex to read either.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/goo-studio/",
          // Signed-in only: a crawler is sent to the sign-in host.
          "/saved",
          "/profile",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
