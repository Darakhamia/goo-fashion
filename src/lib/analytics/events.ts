// The site's analytics events: one list for the browser (track) and the server
// (/api/analytics/event accepts only these names). Every name here is sent
// somewhere — scripts/analytics-check.mjs fails CI on a name nobody sends.
// Where each one fires: docs/wiki/analytics.md. Plain data, no browser API, so
// that script loads it in Node.

export const ANALYTICS_EVENTS = [
  "product_view",     // a product page opened
  "outfit_view",      // a look page opened
  "like_product",     // heart on a product turned on
  "unlike_product",   // … and off
  "like_outfit",      // heart on a look turned on
  "unlike_outfit",    // … and off
  "save_outfit",      // a look saved: builder's Save dialog, the welcome wizard
  "generate_start",   // a look photo asked for
  "generate_success", // … the photo came back
  "generate_error",   // … it did not (reason: plan | failed | network)
  "sign_up",          // a new account's first sign-in
  "sign_in",          // a returning account signed in
  "subscribe_click",  // "Subscribe" pressed on /subscribe
  "plan_upgrade",     // the paid plan confirmed after the bank's page
  "stylist_open",     // the stylist chat opened
  "builder_open",     // the builder opened
  "search",           // a search on Browse
  "add_to_cart",      // a piece put in the bag
  "shop_click",       // a store's page opened for a piece
] as const;

export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[number];

const KNOWN = new Set<string>(ANALYTICS_EVENTS);

export function isAnalyticsEvent(name: unknown): name is AnalyticsEventName {
  return typeof name === "string" && KNOWN.has(name);
}
