import type { Metadata } from "next";
import { SubcategoryView, subcategoryMetadata } from "./view";

// Cached and regenerated at most every five minutes, like a product page.
export const revalidate = 300;
export async function generateStaticParams(): Promise<{ category: string; subcategory: string }[]> {
  return [];
}

interface Props {
  params: Promise<{ category: string; subcategory: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category, subcategory } = await params;
  return subcategoryMetadata(category, subcategory, 1);
}

/** A subcategory's landing page, its first 96 products. */
export default async function SubcategoryPage({ params }: Props) {
  const { category, subcategory } = await params;
  return <SubcategoryView category={category} subcategory={subcategory} n={1} />;
}
