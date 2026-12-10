import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { requireAdmin } from "@/lib/server/admin-auth";

// The page itself is a client component, so its metadata lives here. /report is
// an internal tool for the team — keep it out of search results.
export const metadata: Metadata = {
  title: "Bug Report",
  robots: { index: false, follow: false },
};

// Who may see the form is decided per request, never cached.
export const dynamic = "force-dynamic";

/*
 * /report is for the team only (G2-87): the same people as the admin panel
 * (ADMIN_USER_IDS or isAdmin in Clerk). A guest is sent to sign in and comes
 * back here; a signed-in user outside the team gets the plain 404, so the page
 * tells a stranger nothing about the form.
 */
export default async function ReportLayout({ children }: { children: React.ReactNode }) {
  const { userId } = await auth();
  if (!userId) redirect("/login?redirect_url=%2Freport");
  if (!(await requireAdmin())) notFound();
  return children;
}
