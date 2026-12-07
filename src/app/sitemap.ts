import type { MetadataRoute } from "next";
import { readSitemapSections, SITEMAP_PARTS, type SitemapPart } from "@/lib/server/sitemap-sections";

export const revalidate = 3600;

/**
 * The sitemap in four files (G2-70): /sitemap/products.xml, /sitemap/brands.xml,
 * /sitemap/outfits.xml, /sitemap/pages.xml. Next serves no index of its own:
 * `/sitemap.xml` is src/app/sitemap-index.xml/route.ts, by a rewrite in
 * next.config.ts. What goes in each part: lib/server/sitemap-sections.
 */
export async function generateSitemaps() {
  return SITEMAP_PARTS.map((id) => ({ id }));
}

export default async function sitemap({ id }: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  const part = (await id) as SitemapPart;
  const sections = await readSitemapSections();
  return sections[part] ?? [];
}
