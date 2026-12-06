import type { Metadata } from "next";
import type { ReactNode } from "react";

// The tab title: "Outfits · GOO Admin".
export const metadata: Metadata = { title: "Outfits" };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
