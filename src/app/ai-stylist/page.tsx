import FeaturePage, { featureMetadata } from "@/components/features/FeaturePage";

// /ai-stylist — a page about one thing GOO does (G2-27). Rebuilt hourly for a fresh example look.
export const revalidate = 3600;
export const metadata = featureMetadata("ai-stylist");

export default function Page() {
  return <FeaturePage id="ai-stylist" />;
}
