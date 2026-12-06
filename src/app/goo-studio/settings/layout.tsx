import type { Metadata } from "next";
import type { ReactNode } from "react";

// The tab title: "Settings · GOO Admin".
export const metadata: Metadata = { title: "Settings" };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
