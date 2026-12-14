// ISR: serve a cached page, regenerate at most once a minute — homepage
// content (looks, new pieces, counts) doesn't change in real time.
export const revalidate = 60;

import type { Metadata } from "next";
import HomeHero from "@/components/home/HomeHero";
import { HomeLooks, HowGooWorks, NewInRail } from "@/components/home/HomeSections";
import { getHomepageLooks, getNewInProducts, getOutfitById, readHomepageLookId } from "@/lib/data/db";
import { catalogueCounts } from "@/lib/server/landing";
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
 * a different one each day; with none starred, one of the newest. Used when
 * no look is chosen in Settings → Homepage look, or the chosen one is gone.
 */
function lookOfTheDay(looks: Outfit[]): Outfit | null {
  const featured = looks.filter((o) => o.isHomepageFeatured);
  const pool = featured.length > 0 ? featured : looks;
  if (pool.length === 0) return null;
  const day = Math.floor(Date.now() / 86_400_000);
  return pool[day % pool.length];
}

/**
 * The look chosen in Settings (G2-79), or null: none chosen, a failed read,
 * or a look that was unpublished or deleted since — the homepage then quietly
 * takes the look of the day.
 */
async function chosenLook(): Promise<Outfit | null> {
  const { id } = await readHomepageLookId();
  return id ? ((await getOutfitById(id)) ?? null) : null;
}

// G2-18, variant Б: what GOO is and one main button beside the look of the
// day, then "New in", the looks people build and how it works. The header and
// footer are the layout's.
export default async function HomePage() {
  const [{ outfits, total }, newIn, counts, chosen] = await Promise.all([
    getHomepageLooks(LOOKS),
    getNewInProducts(NEW_IN),
    // The same numbers /brands and /sitemap-page quote (G2-176).
    catalogueCounts(),
    chosenLook(),
  ]);
  const look = chosen ?? lookOfTheDay(outfits);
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
