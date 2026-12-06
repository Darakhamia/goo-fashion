import type { Metadata } from "next";
import type { ReactNode } from "react";

// The tab title: "Retailers · GOO Admin".
export const metadata: Metadata = { title: "Retailers" };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
