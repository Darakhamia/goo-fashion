import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import LandingView, { landingMetadata } from "@/components/landing/LandingView";
import { brandLanding, landingCopy, loadLandingCatalog, relatedLinks } from "@/lib/server/landing";

/**
 * A brand's landing page, page `n` of it: `/brands/x` and `/brands/x?page=n`
 * (the second reaches `page/[n]` through next.config rewrites, G2-97).
 */
const load = cache(async (slug: string, n: number) => {
  const page = await brandLanding(slug, n);
  if (!page) return undefined;
  const { tree } = await loadLandingCatalog();
  return { page, copy: landingCopy(page, tree) };
});

export async function brandMetadata(slug: string, n: number): Promise<Metadata> {
  const found = await load(slug, n);
  return found ? landingMetadata(found.page, found.copy) : {};
}

/** A brand's products and its lines', newest first, 96 to a page. */
export async function BrandView({ slug, n }: { slug: string; n: number }) {
  const found = await load(slug, n);
  if (!found) notFound();
  const { page, copy } = found;

  return (
    <LandingView
      page={page}
      copy={copy}
      eyebrow="Brand"
      eyebrowUk="Бренд"
      crumbs={[
        { label: "Home", labelUk: "Головна", href: "/" },
        { label: "Brands", labelUk: "Бренди", href: "/brands" },
        // A line sits under its brand: Brands / adidas / adidas Originals.
        ...(page.parent ? [{ label: page.parent.name, href: page.parent.path }] : []),
        n > 1 ? { label: page.name, href: page.path } : { label: page.name },
      ]}
      related={await relatedLinks(page)}
    />
  );
}
