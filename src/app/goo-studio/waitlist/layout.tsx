import type { Metadata } from "next";
import type { ReactNode } from "react";

// The tab title: "Waitlist · GOO Admin".
export const metadata: Metadata = { title: "Waitlist" };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
