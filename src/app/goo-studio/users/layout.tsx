import type { Metadata } from "next";
import type { ReactNode } from "react";

// The tab title: "Users · GOO Admin".
export const metadata: Metadata = { title: "Users" };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
