"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { getStoredConsent, onConsentChange } from "@/lib/consent";

/**
 * PostHog product analytics — session replays, funnels, heatmaps, retention.
 * Activates only when NEXT_PUBLIC_POSTHOG_KEY is set AND the visitor accepted
 * analytics cookies via the consent banner; otherwise renders nothing and
 * ships no extra work. The library itself is imported dynamically so it
 * stays out of the bundle when unconfigured or declined.
 *
 * The admin (/goo-studio) is never recorded: nothing is sent there — no
 * pageviews, clicks, page-leave events or session replay (G2-64).
 * - Opening the admin directly: PostHog is not started at all.
 * - Coming to the admin from the site: capturing is switched off
 *   (opt_out_capturing stops every event and the replay) and switched back on
 *   when the admin leaves for the site, without an extra "$opt_in" event.
 */
const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com";

const ADMIN_PATH = "/goo-studio";

function isAdminPath(pathname: string | null): boolean {
  return !!pathname && (pathname === ADMIN_PATH || pathname.startsWith(ADMIN_PATH + "/"));
}

export default function PostHogTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [consented, setConsented] = useState(false);
  const inAdmin = isAdminPath(pathname);

  useEffect(() => {
    setConsented(getStoredConsent() === "accepted");
    return onConsentChange((value) => {
      setConsented(value === "accepted");
      if (value === "declined") {
        import("posthog-js").then(({ default: posthog }) => {
          if (posthog.__loaded) posthog.opt_out_capturing();
        });
      }
    });
  }, []);

  useEffect(() => {
    if (!POSTHOG_KEY || !consented) return;
    import("posthog-js").then(({ default: posthog }) => {
      if (inAdmin) {
        // Never start PostHog in the admin; if the site started it, mute it.
        if (posthog.__loaded && !posthog.has_opted_out_capturing()) posthog.opt_out_capturing();
        return;
      }
      if (!posthog.__loaded) {
        posthog.init(POSTHOG_KEY, {
          api_host: POSTHOG_HOST,
          capture_pageview: false, // we capture manually on route change below
          capture_pageleave: true,
          persistence: "localStorage+cookie",
        });
      }
      // The opt-out is stored in the browser, so it can come from an earlier
      // admin visit or from declining and then accepting on the cookie page.
      // The visitor has accepted now and is on the site — capture again.
      if (posthog.has_opted_out_capturing()) {
        posthog.opt_in_capturing({ captureEventName: false });
      }
    });
  }, [consented, inAdmin]);

  // Capture SPA route changes as pageviews
  useEffect(() => {
    if (!POSTHOG_KEY || !consented || !pathname || inAdmin) return;
    import("posthog-js").then(({ default: posthog }) => {
      if (!posthog.__loaded || posthog.has_opted_out_capturing()) return;
      const url = searchParams?.size
        ? `${window.location.origin}${pathname}?${searchParams.toString()}`
        : `${window.location.origin}${pathname}`;
      posthog.capture("$pageview", { $current_url: url });
    });
  }, [pathname, searchParams, consented, inAdmin]);

  return null;
}
