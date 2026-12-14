"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  beacon,
  getSessionId,
  getCountryCode,
  cachedCountryCode,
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
 * Page views wait for a free moment of the main thread (G2-164). Analytics is
 * not what the visitor came for: sent straight from the first effects, its
 * work landed in the long task right after hydration, when a phone is busiest
 * and a tap waits. A view still waiting is sent at once when the page is
 * hidden or left (`pagehide`, `visibilitychange`), so a visitor who leaves
 * within a second is still counted; otherwise within 3 s.
 */
const waiting = new Set<(leaving: boolean) => void>();
let flushOnHide = false;

function runWaiting(work: (leaving: boolean) => void, leaving: boolean): void {
  if (waiting.delete(work)) work(leaving);
}

function flushWaiting(): void {
  for (const work of [...waiting]) runWaiting(work, true);
}

function whenIdle(work: (leaving: boolean) => void): void {
  waiting.add(work);
  if (!flushOnHide) {
    flushOnHide = true;
    window.addEventListener("pagehide", flushWaiting);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") flushWaiting();
    });
  }
  const run = () => runWaiting(work, false);
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(run, { timeout: 3000 });
  else window.setTimeout(run, 200);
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

    // What the view records is read now, at the address it belongs to: a
    // quick click to the next page must not take this page's UTM or referrer.
    const view: ViewInput = {
      pathname,
      isHardLoad,
      ua: navigator.userAgent,
      search: window.location.search,
      referrer: document.referrer || null,
    };
    whenIdle((leaving) => sendView(view, leaving));
  }, [pathname]);

  // ── Web vitals (attach once) ────────────────────────────────────────────
  useEffect(() => {
    if (vitalsAttached.current) return;
    vitalsAttached.current = true;
    // LCP, FCP and TTFB measure the tab's hard load; one that opened on the
    // admin panel measured an admin page, whatever path it reports from.
    if (shouldSkip(location.pathname)) return;

    // Attached at once, not when idle: web-vitals reports LCP when the page is
    // first hidden, and a library that arrives after that misses it.
    let cancelled = false;
    attachVitals(() => cancelled);
    return () => { cancelled = true; };
  }, []);

  return null;
}

interface ViewInput {
  pathname: string;
  isHardLoad: boolean;
  ua: string;
  search: string;
  referrer: string | null;
}

/** The page view, with the hard load's timings when this is the tab's first page. */
function sendView({ pathname, isHardLoad, ua, search, referrer }: ViewInput, leaving: boolean) {
  const device  = detectDevice(ua);
  const browser = detectBrowser(ua);
  const os      = detectOS(ua);
  const { utmSource, utmMedium, utmCampaign } = parseUTM(search);

  const nav = isHardLoad
    ? (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)
    : undefined;
  const load_ms = nav ? Math.round(nav.loadEventEnd - nav.startTime) : null;
  // Same definition as web-vitals' TTFB (from the start of the navigation),
  // so the two cannot disagree.
  const ttfb_ms = nav ? Math.round(nav.responseStart - nav.startTime) : null;

  const send = (country: string | null) =>
    beacon("/api/analytics/pageview", {
      session_id: getSessionId(),
      path:     pathname,
      referrer,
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
  // Leaving the page: send now, with the saved country if there is one (the
  // server finds it from the IP otherwise) — a request to Cloudflare would not
  // finish. Otherwise resolve it via Cloudflare's trace (cached 24 h), then send.
  if (leaving) send(cachedCountryCode());
  else getCountryCode().then(send);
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
