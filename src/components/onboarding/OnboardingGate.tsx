"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useUser } from "@/components/auth/clerk-client";
import { WELCOME_PATH, gateApplies, needsOnboarding, readLocalOnboarding } from "@/lib/onboarding";

/**
 * Sends a freshly made account to the onboarding wizard (G2-24).
 *
 * Sign-up on /register lands on /welcome by itself (AuthForm). A shopper who
 * signs up in Clerk's window instead — opened by a like or "Save look" — comes
 * back to the page they were on; this sends them on to the wizard, with that
 * page as `next`, so "Skip" and "Done" bring them back to it.
 *
 * Only an account made in the last NEW_ACCOUNT_MS that has neither finished nor
 * skipped the wizard, and never from the checkout or sign-in pages
 * (lib/onboarding `gateApplies`). Renders nothing.
 */
export function OnboardingGate() {
  const { user, isLoaded } = useUser();
  const pathname = usePathname();
  const router = useRouter();
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current || !isLoaded || !user) return;
    if (!gateApplies(pathname)) return;
    if (!needsOnboarding(user.createdAt, user.unsafeMetadata, Date.now(), readLocalOnboarding(user.id))) return;
    sent.current = true;
    const here = `${pathname}${window.location.search}`;
    router.replace(`${WELCOME_PATH}?next=${encodeURIComponent(here)}`);
  }, [isLoaded, user, pathname, router]);

  return null;
}
