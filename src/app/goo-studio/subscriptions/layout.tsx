import type { Metadata } from "next";
import type { ReactNode } from "react";

// The tab title: "Subscriptions · GOO Admin".
export const metadata: Metadata = { title: "Subscriptions" };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
