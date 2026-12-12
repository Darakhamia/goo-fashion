import type { Metadata } from "next";
import { socialImageUrl } from "@/lib/image";
import { cache } from "react";
import { notFound } from "next/navigation";
import { getProductById, getRelatedProducts, getOutfitsByProductId, getBrandLogos, getAllColorGroups } from "@/lib/data/db";
import ProductClient from "@/components/product/ProductClient";
import JsonLd from "@/components/seo/JsonLd";
import {
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  SITE_URL,
  absoluteUrl,
  fittedTitle,
  breadcrumbJsonLd,
  displayedPriceLabel,
  productJsonLd,
  primaryVariantId,
  productMetaDescription,
  productTitle,
} from "@/lib/seo";
import { cheapestOffer, storefrontRates } from "@/lib/server/fx";
import { loadCategoryTree } from "@/lib/server/category-tree";
import { groupForProduct, resolveSubcategory } from "@/lib/categories";
import { categoryPath, isTwinSubcategory, subcategoryPath } from "@/lib/landing-paths";
import { displayProductName } from "@/lib/product-name";

// ISR: a product page is served from cache and regenerated at most every five
// minutes — it was rendered from the database on every visit.
export const revalidate = 300;

// `revalidate` alone caches nothing here: a dynamic segment with no
// generateStaticParams is rendered per request. An empty list prerenders no
// product at build time and caches each one on its first visit instead, which
// is also what lets revalidatePath(`/product/${id}`) in the product API
// refresh it after an edit.
export async function generateStaticParams(): Promise<{ id: string }[]> {
  return [];
}

interface Props {
  params: Promise<{ id: string }>;
}

// generateMetadata and the page both need the product; one request reads it
// once. A failed read throws rather than reading as "no such product", so a
// database hiccup is not cached as a 404 for the next five minutes.
const loadProduct = cache((id: string) => getProductById(id, { throwOnError: true }));

// The page shows four of each.
const RELATED_COUNT = 4;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const product = await loadProduct(id);
  if (!product) return {};

  const [lowest, { rates }] = await Promise.all([
    cheapestOffer(product.retailers, { amount: product.priceMin, currency: product.currency }),
    storefrontRates(),
  ]);

  // The price as the page shows it — the same store, the same rate table the
  // root layout renders the page with — so the snippet and the page agree
  // (G2-107); none when no store has a real price (G2-98) — the page then
  // shows no "$0" either.
  const price = lowest.amount > 0 ? displayedPriceLabel(lowest.amount, lowest.currency, rates) : null;
  // Name, brand, price and the number of stores (lib/seo); the root layout's
  // title template adds the site name.
  const title = productTitle(product, price);
  const canonical = `${SITE_URL}/product/${primaryVariantId(product)}`;
  const description = productMetaDescription(product, price);

  const ogImage = socialImageUrl(product.imageUrl);
  return {
    title: fittedTitle(title),
    description,
    // A colour variant points at its group's main product (lib/seo).
    alternates: { canonical },
    openGraph: {
      title,
      description,
      siteName: SITE_NAME,
      url: canonical,
      type: "website",
      // Fall back to the site-wide branded card when the product has no photo,
      // so shared links always render with an image.
      // In a format the networks show (G2-130): AVIF goes out as JPEG.
      images: ogImage
        ? [{ url: ogImage, alt: displayProductName(product) }]
        : [DEFAULT_OG_IMAGE],
    },
  };
}

export default async function ProductDetailPage({ params }: Props) {
  const { id } = await params;
  const product = await loadProduct(id);
  if (!product) notFound();

  const variantIds = [product.id, ...(product.variants?.map((v) => v.id) ?? [])];

  // Narrow reads: a few products from the same category, and only the outfits
  // that contain this piece — not the whole catalogue and every outfit.
  const [relatedProducts, outfitsWithProduct, retailerLogos, colorGroups, categoryTree, { rates }] = await Promise.all([
    getRelatedProducts(product, RELATED_COUNT),
    getOutfitsByProductId(variantIds, RELATED_COUNT),
    getBrandLogos(),
    // Fetched here rather than in the client so the colour breadcrumb is right
    // in the first paint: a label that arrives late would flicker in above the
    // fold, and it is a link a crawler should see.
    getAllColorGroups(),
    // The breadcrumb markup names the same category pages the visible trail links to.
    loadCategoryTree(),
    // The rate table the page prints with, for the markup's offers (G2-107).
    storefrontRates(),
  ]);

  // Each retailer's price is in that store's currency, so the cheapest is
  // chosen on one scale and shown in its own currency (see `cheapestOffer`).
  const lowest = await cheapestOffer(product.retailers, {
    amount: product.priceMin,
    currency: product.currency,
  });

  const group = groupForProduct(product.category, product.subcategory, categoryTree.groups);
  const subcategory = resolveSubcategory(product.category, product.subcategory, categoryTree.groups);
  const breadcrumb = breadcrumbJsonLd([
    { name: "Home", url: SITE_URL },
    { name: "Browse", url: absoluteUrl("/browse") },
    ...(group ? [{ name: group.label, url: absoluteUrl(categoryPath(group.id)) }] : []),
    ...(group && subcategory && !isTwinSubcategory(group, subcategory) ? [{ name: subcategory, url: absoluteUrl(subcategoryPath(group.id, subcategory)) }] : []),
    // The last crumb as the page shows it (G2-93).
    { name: displayProductName(product) },
  ]);

  return (
    <div className="min-h-screen">
      <JsonLd data={[productJsonLd(product, rates), breadcrumb]} />
      <div className="max-w-[1440px] mx-auto px-3 md:px-12">
        <ProductClient
          product={product}
          relatedProducts={relatedProducts}
          outfitsWithProduct={outfitsWithProduct}
          lowestPrice={lowest.amount}
          lowestPriceCurrency={lowest.currency}
          retailerLogos={retailerLogos}
          colorGroups={colorGroups}
        />
      </div>
    </div>
  );
}
