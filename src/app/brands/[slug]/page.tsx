import type { Metadata } from "next";
import { BrandView, brandMetadata } from "./view";

// Cached and regenerated at most every five minutes, like a product page; an
// empty list prerenders none at build time and caches each on its first visit.
export const revalidate = 300;
export async function generateStaticParams(): Promise<{ slug: string }[]> {
  return [];
}

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return brandMetadata(slug, 1);
}

/** A brand's landing page, its first 96 products. */
export default async function BrandPage({ params }: Props) {
  const { slug } = await params;
  return <BrandView slug={slug} n={1} />;
}
