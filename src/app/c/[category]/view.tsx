import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import LandingView, { landingMetadata } from "@/components/landing/LandingView";
import { categoryLanding, landingCopy, loadLandingCatalog, relatedLinks } from "@/lib/server/landing";
import { ukCategory } from "@/lib/i18n/catalog-uk";

/** `/c/footwear` and `/c/footwear?page=n` (G2-97). */
const load = cache(async (groupId: string, n: number) => {
  const page = await categoryLanding(groupId, n);
  if (!page?.count) return undefined;
  const { tree } = await loadLandingCatalog();
  return { page, copy: landingCopy(page, tree) };
});

export async function categoryMetadata(category: string, n: number): Promise<Metadata> {
  const found = await load(decodeURIComponent(category), n);
  return found ? landingMetadata(found.page, found.copy) : {};
}

/** A category group's landing page — "Footwear", "Outerwear". */
export async function CategoryView({ category, n }: { category: string; n: number }) {
  const found = await load(decodeURIComponent(category), n);
  if (!found) notFound();
  const { page, copy } = found;
  const name = { label: page.name, labelUk: ukCategory(page.name) };

  return (
    <LandingView
      page={page}
      copy={copy}
      eyebrow="Category"
      eyebrowUk="Категорія"
      crumbs={[
        { label: "Home", labelUk: "Головна", href: "/" },
        { label: "Browse", labelUk: "Каталог", href: "/browse" },
        n > 1 ? { ...name, href: page.path } : name,
      ]}
      related={await relatedLinks(page)}
    />
  );
}
