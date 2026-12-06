import type { Metadata } from "next";
import type { ReactNode } from "react";

// The tab title: "Brands · GOO Admin".
export const metadata: Metadata = { title: "Brands" };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
