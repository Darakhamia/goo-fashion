import FeaturePage, { featureMetadata } from "@/components/features/FeaturePage";

// /look-builder — a page about one thing GOO does (G2-27). Rebuilt every 5 minutes, like the product and outfit pages,
// so the example's prices are today's (G2-147).
export const revalidate = 300;
export const metadata = featureMetadata("look-builder");

export default function Page() {
  return <FeaturePage id="look-builder" />;
}
