import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

// The page itself is a client component, so its metadata lives here.
export const metadata: Metadata = pageMetadata({
  title: "Outfit Builder",
  description:
    "Put an outfit together from pieces across stores, see the total price and preview the look with AI before you buy.",
  path: "/builder",
  // The app itself, ~4 MB of client code with nothing to index; products link
  // here with ?top=… and the like, so it stays crawlable and says noindex
  // rather than being blocked in robots.txt (G2-167).
  noindex: true,
});

export default function BuilderLayout({ children }: { children: React.ReactNode }) {
  return children;
}
