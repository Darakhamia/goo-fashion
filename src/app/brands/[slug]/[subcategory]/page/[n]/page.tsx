import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { landingPageNumber } from "@/lib/server/landing";
import { BrandSubcategoryView, brandSubcategoryMetadata } from "../../view";

// /brands/x/boots?page=n, rewritten here (next.config) so each page is cached like the first.
export const revalidate = 300;
export async function generateStaticParams(): Promise<{ slug: string; subcategory: string; n: string }[]> {
  return [];
}

interface Props {
  params: Promise<{ slug: string; subcategory: string; n: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, subcategory, n } = await params;
  const pageNo = landingPageNumber(n);
  return pageNo ? brandSubcategoryMetadata(slug, subcategory, pageNo) : {};
}

/** Page n of one brand's pieces of one kind. */
export default async function BrandSubcategoryPageN({ params }: Props) {
  const { slug, subcategory, n } = await params;
  const pageNo = landingPageNumber(n);
  if (!pageNo) notFound();
  return <BrandSubcategoryView slug={slug} subcategory={subcategory} n={pageNo} />;
}
