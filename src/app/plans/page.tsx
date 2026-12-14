import { PLAN_PRICE_UAH } from "@/lib/plans";
import { getLatestOutfits, getProductById } from "@/lib/data/db";
import { primaryVariantId } from "@/lib/seo";
import type { Product } from "@/lib/types";
import { PlansView, type ExampleLook } from "./PlansView";
import { PLAN_CARDS_ID, riseOnView } from "./rise-on-view";

/*
 * /plans (G2-25, mockup «Тарифы А»). The server part: real prices and an
 * example outfit image; everything the visitor clicks is in PlansView.
 *
 * Prices are read here because MONOBANK_PRICE_* are server-only variables: in
 * the client bundle PLAN_PRICE_UAH is always the 399 / 999 / 1799 fallback,
 * so a price changed in the environment never reached the page. The page is
 * rebuilt hourly, which also picks a fresh example look.
 */
export const revalidate = 3600;

/**
 * The product page a piece links to: its colour group's main product, the one
 * every colour names as canonical and the sitemap lists (G2-167). An outfit
 * stores the exact colour it was made with, so linking to that id sent
 * crawlers to a page that points elsewhere.
 */
async function linkedProductId(product: Product): Promise<string> {
  if (!product.variantGroupId) return product.id;
  const withGroup = await getProductById(product.id).catch(() => undefined);
  return withGroup ? primaryVariantId(withGroup) : product.id;
}

async function exampleLook(): Promise<ExampleLook | null> {
  try {
    const looks = await getLatestOutfits({ limit: 24 });
    const look = looks.find((o) => o.imageUrl && o.items.length >= 3) ?? looks.find((o) => o.imageUrl);
    if (!look) return null;
    const shown = look.items.filter((i) => i.product.imageUrl).slice(0, 4);
    const pieces = await Promise.all(
      shown.map(async ({ product }) => ({
        id: await linkedProductId(product),
        name: product.name,
        brand: product.brand,
        imageUrl: product.imageUrl,
      })),
    );
    return {
      id: look.id,
      name: look.name,
      imageUrl: look.imageUrl,
      pieces,
      total: look.items.length,
    };
  } catch {
    return null;
  }
}

export default async function PlansPage() {
  const example = await exampleLook();
  return (
    <>
      <PlansView pricesUah={{ ...PLAN_PRICE_UAH }} example={example} />
      {/* Before the cards are painted: those below the first screen wait to
          be scrolled to (rise-on-view.ts, G2-122). */}
      <script dangerouslySetInnerHTML={{ __html: `(${riseOnView.toString()})(document.getElementById(${JSON.stringify(PLAN_CARDS_ID)}))` }} />
    </>
  );
}
