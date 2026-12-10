import type { Metadata } from "next";
import { CategoryView, categoryMetadata } from "./view";

// Cached and regenerated at most every five minutes, like a product page.
export const revalidate = 300;
export async function generateStaticParams(): Promise<{ category: string }[]> {
  return [];
}

interface Props {
  params: Promise<{ category: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  return categoryMetadata(category, 1);
}

/** A category group's landing page, its first 96 products. */
export default async function CategoryPage({ params }: Props) {
  const { category } = await params;
  return <CategoryView category={category} n={1} />;
}
