"use client";

// Public surface for domain-event tracking. Use in product pages, outfit
// pages, builder, etc. Non-blocking.
//
// Usage: track("product_view", { targetId: product.id })
// The names: lib/analytics/events.ts.

import { beacon, getSessionId } from "./session";
import { isUntrackedPath } from "./paths";
import type { AnalyticsEventName } from "./events";

export type { AnalyticsEventName };

export function track(event: AnalyticsEventName, props: { targetId?: string; [k: string]: unknown } = {}) {
  if (typeof window === "undefined") return;
  // The admin panel is not the site (G2-64): its events are not sent at all.
  // The server drops them too, for an old tab that still would.
  if (isUntrackedPath(window.location.pathname)) return;
  const payload = {
    event,
    session_id: getSessionId(),
    path: window.location.pathname,
    target_id: props.targetId ?? null,
    props: Object.keys(props).length ? props : null,
  };
  beacon("/api/analytics/event", payload);
}
