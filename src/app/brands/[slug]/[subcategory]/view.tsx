import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import LandingView, { landingMetadata } from "@/components/landing/LandingView";
import { brandSubcategoryLanding, landingCopy, loadLandingCatalog, relatedLinks } from "@/lib/server/landing";
import { ukCategory } from "@/lib/i18n/catalog-uk";

/** `/brands/x/boots` and `/brands/x/boots?page=n` (G2-97). */
const load = cache(async (slug: string, subcategory: string, n: number) => {
  const page = await brandSubcategoryLanding(slug, subcategory, n);
  if (!page?.count) return undefined;
  const { tree } = await loadLandingCatalog();
  return { page, copy: landingCopy(page, tree) };
});

export async function brandSubcategoryMetadata(slug: string, subcategory: string, n: number): Promise<Metadata> {
  const found = await load(slug, subcategory, n);
  return found ? landingMetadata(found.page, found.copy) : {};
}

/**
 * One brand's pieces of one kind — "Timberland Boots", "Balenciaga Sneakers":
 * the query a shopper types when they already know what they want.
 */
export async function BrandSubcategoryView({ slug, subcategory, n }: { slug: string; subcategory: string; n: number }) {
  const found = await load(slug, subcategory, n);
  if (!found) notFound();
  const { page, copy } = found;
  const label = page.facet?.label ?? page.name;
  const labelUk = page.facet ? ukCategory(page.facet.label) : undefined;

  return (
    <LandingView
      page={page}
      copy={copy}
      eyebrow={page.parent?.name ?? "Brand"}
      eyebrowUk={page.parent?.name ?? "Бренд"}
      crumbs={[
        { label: "Home", labelUk: "Головна", href: "/" },
        { label: "Brands", labelUk: "Бренди", href: "/brands" },
        ...(page.parent ? [{ label: page.parent.name, href: page.parent.path }] : []),
        n > 1 ? { label, labelUk, href: page.path } : { label, labelUk },
      ]}
      related={await relatedLinks(page)}
    />
  );
}
