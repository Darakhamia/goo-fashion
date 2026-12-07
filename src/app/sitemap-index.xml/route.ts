import { readSitemapSections, sitemapPartUrl, latest, SITEMAP_PARTS } from "@/lib/server/sitemap-sections";

export const revalidate = 3600;

/**
 * The sitemap index (G2-70): one <sitemap> per file src/app/sitemap.ts serves.
 * Served at /sitemap.xml by a rewrite in next.config.ts — robots.txt and
 * Search Console point there. A part's <lastmod> is the newest
 * among its addresses; a part with none known gets none.
 */
export async function GET() {
  const sections = await readSitemapSections();
  const entries = SITEMAP_PARTS.map((part) => {
    const changed = latest(sections[part].map((r) => r.lastModified));
    return `<sitemap>\n<loc>${sitemapPartUrl(part)}</loc>\n${changed ? `<lastmod>${changed.toISOString()}</lastmod>\n` : ""}</sitemap>`;
  });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join("\n")}\n</sitemapindex>\n`;
  return new Response(xml, { headers: { "Content-Type": "application/xml" } });
}
