import { PLAN_PRICE_UAH } from "@/lib/plans";
import { SubscribeView } from "./SubscribeView";

/*
 * /subscribe — the server part. It only reads the hryvnia prices: as on
 * /plans, MONOBANK_PRICE_* are server-only variables, so in the client bundle
 * PLAN_PRICE_UAH is always the 399 / 999 / 1799 fallback and a price changed
 * in the environment would not match what checkout charges. Everything the
 * visitor clicks is in SubscribeView.
 */
export const revalidate = 3600;

export default function SubscribePage() {
  return <SubscribeView pricesUah={{ ...PLAN_PRICE_UAH }} />;
}
