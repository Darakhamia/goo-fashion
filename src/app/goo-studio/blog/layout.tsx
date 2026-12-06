import type { Metadata } from "next";
import type { ReactNode } from "react";

// The tab title: "Blog · GOO Admin".
export const metadata: Metadata = { title: "Blog" };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
