import type { Metadata } from "next";
import type { ReactNode } from "react";

// The tab title: "Categories · GOO Admin".
export const metadata: Metadata = { title: "Categories" };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
