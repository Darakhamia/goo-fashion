import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { landingPageNumber } from "@/lib/server/landing";
import { BrandView, brandMetadata } from "../../view";

// /brands/x?page=n, rewritten here (next.config) so each page is cached like the first.
export const revalidate = 300;
export async function generateStaticParams(): Promise<{ slug: string; n: string }[]> {
  return [];
}

interface Props {
  params: Promise<{ slug: string; n: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, n } = await params;
  const pageNo = landingPageNumber(n);
  return pageNo ? brandMetadata(slug, pageNo) : {};
}

/** Page n of a brand's landing page. */
export default async function BrandPageN({ params }: Props) {
  const { slug, n } = await params;
  const pageNo = landingPageNumber(n);
  if (!pageNo) notFound();
  return <BrandView slug={slug} n={pageNo} />;
}
