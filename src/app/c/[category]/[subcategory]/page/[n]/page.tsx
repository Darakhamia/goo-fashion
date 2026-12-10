import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { landingPageNumber } from "@/lib/server/landing";
import { SubcategoryView, subcategoryMetadata } from "../../view";

// /c/footwear/boots?page=n, rewritten here (next.config) so each page is cached like the first.
export const revalidate = 300;
export async function generateStaticParams(): Promise<{ category: string; subcategory: string; n: string }[]> {
  return [];
}

interface Props {
  params: Promise<{ category: string; subcategory: string; n: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category, subcategory, n } = await params;
  const pageNo = landingPageNumber(n);
  return pageNo ? subcategoryMetadata(category, subcategory, pageNo) : {};
}

/** Page n of a subcategory's landing page. */
export default async function SubcategoryPageN({ params }: Props) {
  const { category, subcategory, n } = await params;
  const pageNo = landingPageNumber(n);
  if (!pageNo) notFound();
  return <SubcategoryView category={category} subcategory={subcategory} n={pageNo} />;
}
