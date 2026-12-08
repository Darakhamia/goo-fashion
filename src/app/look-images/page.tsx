import FeaturePage, { featureMetadata } from "@/components/features/FeaturePage";

// /look-images — a page about one thing GOO does (G2-27). Rebuilt hourly for a fresh example look.
export const revalidate = 3600;
export const metadata = featureMetadata("look-images");

export default function Page() {
  return <FeaturePage id="look-images" />;
}
