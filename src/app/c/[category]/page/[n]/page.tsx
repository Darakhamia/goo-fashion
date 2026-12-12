import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { landingPageNumber } from "@/lib/server/landing";
import { CategoryView, categoryMetadata } from "../../view";

// /c/footwear?page=n, rewritten here (next.config) so each page is cached like the first.
export const revalidate = 300;
export async function generateStaticParams(): Promise<{ category: string; n: string }[]> {
  return [];
}

interface Props {
  params: Promise<{ category: string; n: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category, n } = await params;
  const pageNo = landingPageNumber(n);
  return pageNo ? categoryMetadata(category, pageNo) : {};
}

/** Page n of a category group's landing page. */
export default async function CategoryPageN({ params }: Props) {
  const { category, n } = await params;
  const pageNo = landingPageNumber(n);
  if (!pageNo) notFound();
  return <CategoryView category={category} n={pageNo} />;
}
