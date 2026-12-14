"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  beacon,
  getSessionId,
  getCountryCode,
  parseUTM,
  detectDevice,
  detectBrowser,
  detectOS,
} from "@/lib/analytics/session";
import { isUntrackedPath as shouldSkip } from "@/lib/analytics/paths";
import { useAuthEvents } from "@/lib/analytics/auth-events";

// ──────────────────────────────────────────────────────────────────────────
// Core Web Vitals reporter — uses next/web-vitals dynamic import (~2KB gz).
// ──────────────────────────────────────────────────────────────────────────
type Metric = {
  name: string;
  value: number;
  rating?: string;
};

function reportVital(m: Metric, path: string, device: string) {
  beacon("/api/analytics/web-vitals", {
    session_id: getSessionId(),
    path,
    metric: m.name,
    value: m.value,
    rating: m.rating ?? null,
    device,
  });
}

/**
 * Runs `work` once the main thread is free (G2-164). Analytics is not what the
 * visitor came for: run straight from the first effects, its work landed in the
 * long task right after hydration, when a phone is busiest and a tap waits.
 * Nothing is lost by waiting — the view is sent within 3 s at the latest, and
 * web-vitals reads the paint and shift entries the browser has buffered.
 */
function whenIdle(work: () => void): void {
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(work, { timeout: 3000 });
  else window.setTimeout(work, 200);
}

export default function AnalyticsTracker() {
  const pathname = usePathname();
  useAuthEvents();
  const lastPathRef = useRef<string | null>(null);
  const vitalsAttached = useRef(false);
  // The browser keeps one navigation-timing entry per tab: the hard load. A
  // client-side transition has no load of its own, so reading that entry again
  // stamped every later page with the first page's timings.
  const hardLoadPending = useRef(true);

  // ── Page view ───────────────────────────────────────────────────────────
  useEffect(() => {
    if (!pathname) return;
    // Consumed even when the view is skipped: a tab that opened on the admin
    // panel has no public page whose load it measured.
    const isHardLoad = hardLoadPending.current;
    hardLoadPending.current = false;
    if (shouldSkip(pathname)) return;
    if (lastPathRef.current === pathname) return;
    lastPathRef.current = pathname;

    whenIdle(() => sendView(pathname, isHardLoad));
  }, [pathname]);

  // ── Web vitals (attach once) ────────────────────────────────────────────
  useEffect(() => {
    if (vitalsAttached.current) return;
    vitalsAttached.current = true;
    // LCP, FCP and TTFB measure the tab's hard load; one that opened on the
    // admin panel measured an admin page, whatever path it reports from.
    if (shouldSkip(location.pathname)) return;

    let cancelled = false;
    whenIdle(() => {
      if (!cancelled) attachVitals(() => cancelled);
    });
    return () => { cancelled = true; };
  }, []);

  return null;
}

/** The page view, with the hard load's timings when this is the tab's first page. */
function sendView(pathname: string, isHardLoad: boolean) {
  const ua = navigator.userAgent;
  const device  = detectDevice(ua);
  const browser = detectBrowser(ua);
  const os      = detectOS(ua);
  const { utmSource, utmMedium, utmCampaign } = parseUTM(window.location.search);

  const nav = isHardLoad
    ? (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)
    : undefined;
  const load_ms = nav ? Math.round(nav.loadEventEnd - nav.startTime) : null;
  // Same definition as web-vitals' TTFB (from the start of the navigation),
  // so the two cannot disagree.
  const ttfb_ms = nav ? Math.round(nav.responseStart - nav.startTime) : null;

  // Resolve country via Cloudflare trace (cached 24h), then beacon.
  getCountryCode().then((country) => {
    beacon("/api/analytics/pageview", {
      session_id: getSessionId(),
      path:     pathname,
      referrer: document.referrer || null,
      utm_source:   utmSource   ?? null,
      utm_medium:   utmMedium   ?? null,
      utm_campaign: utmCampaign ?? null,
      country,
      device,
      browser,
      os,
      load_ms: load_ms && load_ms > 0 && load_ms < 600_000 ? load_ms : null,
      ttfb_ms: ttfb_ms && ttfb_ms > 0 && ttfb_ms < 600_000 ? ttfb_ms : null,
    });
  });
}

function attachVitals(cancelled: () => boolean) {
  const device = detectDevice(navigator.userAgent);
  import("web-vitals").then((wv) => {
    if (cancelled()) return;
    // CLS and INP report late — on leaving the tab — so check the path again.
    const report = (m: Metric) => {
      const path = location.pathname;
      if (!shouldSkip(path)) reportVital(m, path, device);
    };
    wv.onLCP(report);
    wv.onINP(report);
    wv.onCLS(report);
    wv.onFCP(report);
    wv.onTTFB(report);
  }).catch(() => {
    /* web-vitals not installed — skip silently */
  });
}
