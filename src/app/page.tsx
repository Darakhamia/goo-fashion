// ISR: serve a cached page, regenerate at most once a minute — homepage
// content (looks, new pieces, counts) doesn't change in real time.
export const revalidate = 60;

import type { Metadata } from "next";
import HomeHero from "@/components/home/HomeHero";
import { HomeLooks, HowGooWorks, NewInRail } from "@/components/home/HomeSections";
import { getCatalogueCounts, getHomepageLooks, getNewInProducts } from "@/lib/data/db";
import JsonLd from "@/components/seo/JsonLd";
import { SITE_NAME, organizationJsonLd, pageMetadata, websiteJsonLd } from "@/lib/seo";
import type { Outfit } from "@/lib/types";

const HOME_TITLE = `${SITE_NAME} — AI Stylist & Outfit Builder`;

export const metadata: Metadata = {
  ...pageMetadata({
    title: HOME_TITLE,
    description:
      "One catalog of pieces from many stores, an outfit builder and an AI stylist. Compare prices and buy each piece from the original store.",
    path: "/",
  }),
  // The brand already leads this one; the layout's " | GOO Fashion" would repeat it.
  title: { absolute: HOME_TITLE },
};

/** Looks read for the page: the look of the day and eight for the grid. */
const LOOKS = 9;
const NEW_IN = 12;

/**
 * The look of the day: one of the looks an admin starred for the homepage,
 * a different one each day; with none starred, one of the newest.
 */
function lookOfTheDay(looks: Outfit[]): Outfit | null {
  const featured = looks.filter((o) => o.isHomepageFeatured);
  const pool = featured.length > 0 ? featured : looks;
  if (pool.length === 0) return null;
  const day = Math.floor(Date.now() / 86_400_000);
  return pool[day % pool.length];
}

// G2-18, variant Б: what GOO is and one main button beside the look of the
// day, then "New in", the looks people build and how it works. The header and
// footer are the layout's.
export default async function HomePage() {
  const [{ outfits, total }, newIn, counts] = await Promise.all([
    getHomepageLooks(LOOKS),
    getNewInProducts(NEW_IN),
    getCatalogueCounts(),
  ]);
  const look = lookOfTheDay(outfits);
  const gridLooks = outfits.filter((o) => o.id !== look?.id).slice(0, LOOKS - 1);

  return (
    <>
      {/* Structured data: Organization + WebSite (the site name in results) */}
      <JsonLd data={[organizationJsonLd(), websiteJsonLd()]} />

      <HomeHero look={look} counts={{ ...counts, looks: total }} />
      <NewInRail products={newIn} />
      <HomeLooks outfits={gridLooks} />
      <HowGooWorks />
    </>
  );
}
