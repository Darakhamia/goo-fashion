import type { Metadata } from "next";
import { BrandSubcategoryView, brandSubcategoryMetadata } from "./view";

// Cached and regenerated at most every five minutes, like a product page.
export const revalidate = 300;
export async function generateStaticParams(): Promise<{ slug: string; subcategory: string }[]> {
  return [];
}

interface Props {
  params: Promise<{ slug: string; subcategory: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, subcategory } = await params;
  return brandSubcategoryMetadata(slug, subcategory, 1);
}

/** One brand's pieces of one kind, the first 96. */
export default async function BrandSubcategoryPage({ params }: Props) {
  const { slug, subcategory } = await params;
  return <BrandSubcategoryView slug={slug} subcategory={subcategory} n={1} />;
}
