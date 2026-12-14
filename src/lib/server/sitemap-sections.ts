/**
 * What goes into the sitemap, part by part (G2-70).
 *
 * `/sitemap.xml` is an index (src/app/sitemap-index.xml/route.ts) of four
 * files, one per part (src/app/sitemap.ts): products, brand and category
 * pages, outfits, everything else. Search Console then reports, per file, how many of
 * its addresses are indexed — the only way to know how many products are.
 *
 * The addresses are the ones the single sitemap used to list, no more, no fewer.
 *
 * <lastmod> is only ever a real date: when the entity last changed (migration
 * 027), or for a section page the newest change among what it lists. A page
 * with no such date gets none — a lastmod of "now" on every fetch is one Google
 * learns to ignore for the whole file.
 */
import type { MetadataRoute } from "next";
import { getAllOutfits, getAllBlogPosts } from "@/lib/data/db";
import { readSitemapProducts } from "@/lib/server/sitemap-products";
import { withTimeout } from "@/lib/server/with-timeout";
import { allLandings } from "@/lib/server/landing";
import { outfitLandingsFrom } from "@/lib/server/outfit-landing";
import { SITE_URL, absoluteUrl, isOutfitIndexable } from "@/lib/seo";
import { FEATURE_IDS, featurePath } from "@/lib/feature-pages";

/** The parts, in the order the index lists them. Each id is a file: /sitemap/<id>.xml. */
export const SITEMAP_PARTS = ["products", "brands", "outfits", "pages"] as const;
export type SitemapPart = (typeof SITEMAP_PARTS)[number];

export type SitemapSections = Record<SitemapPart, MetadataRoute.Sitemap>;

/** Where a part's file is served. */
export function sitemapPartUrl(part: SitemapPart): string {
  return `${SITE_URL}/sitemap/${part}.xml`;
}

/**
 * The "Last updated" date each legal page prints. Keep in step with the page:
 * a lastmod that changes without the page is what teaches Google to ignore it.
 */
const LEGAL_UPDATED: Record<string, string> = {
  "/privacy": "2026-10-14",
  "/terms": "2026-10-14",
  "/cookie": "2026-12-14",
  "/refund": "2026-10-14",
};

/** An entity timestamp as a Date for <lastmod>, or undefined when there is none. */
function toDate(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/** The latest of some dates, or undefined when none is known. */
export function latest(dates: (Date | string | undefined)[]): Date | undefined {
  const known = dates.map((d) => (typeof d === "string" ? toDate(d) : d)).filter((d): d is Date => Boolean(d));
  return known.length ? new Date(Math.max(...known.map((d) => d.getTime()))) : undefined;
}

/** Next writes sitemap image URLs into the XML as they are; `&` must be escaped. */
function xmlUrl(url: string): string {
  return url.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

async function buildSections(): Promise<SitemapSections> {
  // Bounded, not just error-handled: this runs during `next build`, and a
  // database that goes quiet rather than failing would otherwise hang the deploy
  // until the platform's own timeout kills it. See lib/server/with-timeout.
  const [products, outfits, blogPosts, landings] = await Promise.all([
    withTimeout(readSitemapProducts(), [], "sitemap products"),
    withTimeout(getAllOutfits(), [], "sitemap outfits"),
    withTimeout(getAllBlogPosts({ publishedOnly: true }), [], "sitemap posts"),
    withTimeout(allLandings(), [], "sitemap landing pages"),
  ]);

  const productRoutes: MetadataRoute.Sitemap = products.map((p) => ({
    url: `${SITE_URL}/product/${p.id}`,
    lastModified: toDate(p.changed),
    changeFrequency: "weekly",
    priority: 0.8,
    ...(p.photos.length ? { images: p.photos.map(xmlUrl) } : {}),
  }));

  // Outfits without pieces or a picture answer noindex (G2-46); none in the sitemap.
  const outfitRoutes: MetadataRoute.Sitemap = outfits.filter(isOutfitIndexable).map((o) => ({
    url: `${SITE_URL}/outfit/${o.id}`,
    lastModified: toDate(o.updatedAt ?? o.createdAt),
    changeFrequency: "weekly",
    priority: 0.8,
    ...(o.imageUrl && /^https?:\/\//.test(o.imageUrl) ? { images: [xmlUrl(o.imageUrl)] } : {}),
  }));

  const blogRoutes: MetadataRoute.Sitemap = blogPosts.map((p) => ({
    url: `${SITE_URL}/blog/${p.slug}`,
    lastModified: toDate(p.updatedAt),
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  // Brand and category pages that have enough products to be indexed;
  // a page changes when one of its products does.
  const landingRoutes: MetadataRoute.Sitemap = landings
    .filter((l) => l.indexable)
    .map((l) => ({
      url: `${SITE_URL}${l.path}`,
      lastModified: toDate(l.changed),
      changeFrequency: "weekly",
      priority: l.kind === "brand" || l.kind === "category" ? 0.7 : 0.6,
    }));

  // Outfit ideas by style, from the same outfit list.
  const outfitStyleRoutes: MetadataRoute.Sitemap = outfitLandingsFrom(outfits)
    .filter((l) => l.indexable)
    .map((l) => ({
      url: `${SITE_URL}${l.path}`,
      lastModified: latest(l.outfits.map((o) => toDate(o.updatedAt ?? o.createdAt))),
      changeFrequency: "weekly",
      priority: 0.6,
    }));

  const newestProduct = latest(productRoutes.map((r) => r.lastModified));
  const newestOutfit = latest(outfitRoutes.map((r) => r.lastModified));
  const newestPost = latest(blogRoutes.map((r) => r.lastModified));

  // Only public, crawlable pages — no protected, noindex or robots-disallowed routes
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), lastModified: latest([newestOutfit, newestProduct]), changeFrequency: "weekly", priority: 1.0 },
    { url: `${SITE_URL}/browse`, lastModified: latest([newestProduct, newestOutfit]), changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/blog`, lastModified: newestPost, changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE_URL}/brands`, lastModified: newestProduct, changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE_URL}/plans`, changeFrequency: "monthly", priority: 0.6 },
    // One page per feature (G2-27). The example look on each is the newest one.
    ...FEATURE_IDS.map((id) => ({
      url: `${SITE_URL}${featurePath(id)}`,
      lastModified: newestOutfit,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    { url: `${SITE_URL}/about`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/contacts`, changeFrequency: "yearly", priority: 0.4 },
    { url: `${SITE_URL}/sitemap-page`, lastModified: latest([newestProduct, newestOutfit, newestPost]), changeFrequency: "weekly", priority: 0.3 },
    ...Object.entries(LEGAL_UPDATED).map(([path, date]) => ({
      url: `${SITE_URL}${path}`,
      lastModified: new Date(`${date}T00:00:00Z`),
      changeFrequency: "yearly" as const,
      priority: 0.2,
    })),
  ];

  return {
    products: productRoutes,
    brands: landingRoutes,
    outfits: [...outfitStyleRoutes, ...outfitRoutes],
    pages: [...staticRoutes, ...blogRoutes],
  };
}

/**
 * One read serves the index and all four files: `next build` and a crawler
 * fetching the index and its files in a row both ask for them within seconds,
 * and each read is the whole catalogue. Kept briefly, not for the hour the
 * files are cached for — a failed read must not stick.
 */
const SHARE_MS = 60_000;
let shared: { at: number; sections: Promise<SitemapSections> } | null = null;

export function readSitemapSections(): Promise<SitemapSections> {
  if (!shared || Date.now() - shared.at > SHARE_MS) {
    shared = { at: Date.now(), sections: buildSections() };
  }
  return shared.sections;
}
