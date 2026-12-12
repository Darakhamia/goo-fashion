import type { Metadata } from "next";
import { cache } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import LandingView, { landingMetadata } from "@/components/landing/LandingView";
import { landingPageCopy, relatedLinks, subcategoryLanding, twinSubcategoryRedirect } from "@/lib/server/landing";
import { ukCategory } from "@/lib/i18n/catalog-uk";

/** `/c/footwear/boots` and `/c/footwear/boots?page=n` (G2-97). */
const load = cache(async (groupId: string, slug: string, n: number) => {
  // "Dresses" in Dresses has no page of its own: 308 to /c/dresses, same page number (G2-132).
  const twin = await twinSubcategoryRedirect(groupId, slug);
  if (twin) permanentRedirect(n > 1 ? `${twin}?page=${n}` : twin);
  const page = await subcategoryLanding(groupId, slug, n);
  if (!page?.count) return undefined;
  return { page, copy: await landingPageCopy(page) };
});

export async function subcategoryMetadata(category: string, subcategory: string, n: number): Promise<Metadata> {
  const found = await load(decodeURIComponent(category), subcategory, n);
  return found ? landingMetadata(found.page, found.copy) : {};
}

/** A subcategory's landing page — "Boots", "Sneakers". */
export async function SubcategoryView({ category, subcategory, n }: { category: string; subcategory: string; n: number }) {
  const found = await load(decodeURIComponent(category), subcategory, n);
  if (!found) notFound();
  const { page, copy } = found;
  const name = { label: page.name, labelUk: ukCategory(page.name) };

  return (
    <LandingView
      page={page}
      copy={copy}
      eyebrow={page.parent?.name ?? "Category"}
      eyebrowUk={page.parent ? ukCategory(page.parent.name) : "Категорія"}
      crumbs={[
        { label: "Home", labelUk: "Головна", href: "/" },
        { label: "Browse", labelUk: "Каталог", href: "/browse" },
        ...(page.parent ? [{ label: page.parent.name, labelUk: ukCategory(page.parent.name), href: page.parent.path }] : []),
        n > 1 ? { ...name, href: page.path } : name,
      ]}
      related={await relatedLinks(page)}
    />
  );
}
