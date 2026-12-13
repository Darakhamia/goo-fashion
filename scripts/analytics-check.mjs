// Checks the site's own analytics (G2-92), in plain Node:
//
//   npm run analytics:check
//
// 1. The country from the time zone: Kyiv under both names, the main
//    countries of the search report (docs/SEARCH_REPORT_2026-12.md), and every
//    zone this Node knows.
// 2. Which event a fresh sign-in is: sign_up or sign_in.
// 3. Every declared event is sent: each name in src/lib/analytics/events.ts is
//    passed to track() somewhere in src/, and the server takes its list from
//    the same file.
//
// The .ts files are loaded as is (Node strips the types). Exits 1 if any check
// failed, after printing every result.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const { countryFromTimezone } = await import(path.join(ROOT, "src/lib/analytics/timezone-country.ts"));
const { ANALYTICS_EVENTS } = await import(path.join(ROOT, "src/lib/analytics/events.ts"));

let failed = 0;
const check = (name, ok) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
  if (!ok) failed++;
};

// ── 1. Country from the time zone ───────────────────────────────────────────
const zones = {
  "Europe/Kyiv": "UA", "Europe/Kiev": "UA", "Europe/Simferopol": "UA",
  "America/New_York": "US", "America/Chicago": "US", "America/Denver": "US",
  "America/Los_Angeles": "US", "America/Phoenix": "US", "Pacific/Honolulu": "US",
  "Europe/London": "GB", "Europe/Berlin": "DE", "America/Toronto": "CA",
  "America/Vancouver": "CA", "Europe/Paris": "FR", "Europe/Amsterdam": "NL",
  "Europe/Madrid": "ES", "Europe/Rome": "IT", "Australia/Sydney": "AU",
  "Australia/Melbourne": "AU", "Asia/Seoul": "KR", "Europe/Dublin": "IE",
  "Pacific/Auckland": "NZ", "Europe/Warsaw": "PL", "Asia/Calcutta": "IN",
  "Asia/Kolkata": "IN", "America/Buenos_Aires": "AR", "America/Nuuk": "GL",
};
for (const [tz, want] of Object.entries(zones)) {
  const got = countryFromTimezone(tz);
  check(`${tz} → ${want}${got === want ? "" : ` (got ${got})`}`, got === want);
}
check("UTC and an unknown zone → no country", countryFromTimezone("UTC") === null && countryFromTimezone("Mars/Base") === null && countryFromTimezone(undefined) === null);
const unmapped = Intl.supportedValuesOf("timeZone").filter((tz) => !countryFromTimezone(tz));
check(`every zone Node knows has a country${unmapped.length ? ` — missing: ${unmapped.join(", ")}` : ""}`, unmapped.length === 0);

// ── 2. sign_up or sign_in ───────────────────────────────────────────────────
// auth-events.ts imports React and Clerk, so its rule is checked from a copy
// of the function's body, read from the file.
const authSrc = fs.readFileSync(path.join(ROOT, "src/lib/analytics/auth-events.ts"), "utf8");
const fresh = Number(/FRESH_MS = ([\d\s*]+);/.exec(authSrc)[1].split("*").reduce((a, b) => a * Number(b), 1));
const body = /export function authEvent\([\s\S]*?\): [^{]+\{([\s\S]*?)\n\}/.exec(authSrc)[1];
const authEvent = new Function("createdAt", "lastSignInAt", "now", "FRESH_MS", body);
const now = Date.parse("2026-12-10T12:00:00Z");
const min = 60_000;
check("a new account, signed in now → sign_up", authEvent(now - 1 * min, now - 1 * min, now, fresh) === "sign_up");
check("an old account, signed in now → sign_in", authEvent(now - 400 * 24 * 60 * min, now - 2 * min, now, fresh) === "sign_in");
check("signed in an hour ago (already on the site) → nothing", authEvent(now - 400 * 24 * 60 * min, now - 60 * min, now, fresh) === null);
check("no sign-in time, account made now → sign_up", authEvent(now - 1 * min, null, now, fresh) === "sign_up");

// ── 3. Every declared event is sent ─────────────────────────────────────────
const files = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(ts|tsx)$/.test(e.name)) files.push(p);
  }
};
walk(path.join(ROOT, "src"));
// The name inside a one-line track(...) call: track("x", …), or a ternary
// between two names. auth-events.ts sends a computed name: its two come from authEvent().
const sources = files
  .filter((f) => !f.includes(`${path.sep}lib${path.sep}analytics${path.sep}events.ts`))
  // Comments left out: a name in a comment sends nothing.
  .map((f) => [path.relative(ROOT, f), fs.readFileSync(f, "utf8").split("\n").filter((l) => !/^\s*(\/\/|\*)/.test(l)).join("\n")]);
const AUTH = path.join("src", "lib", "analytics", "auth-events.ts");
for (const name of ANALYTICS_EVENTS) {
  const call = new RegExp(`\\btrack\\([^;\\n]*?"${name}"`);
  const where = sources
    .filter(([f, src]) => call.test(src) || (f === AUTH && /track\(event\)/.test(src) && src.includes(`"${name}"`)))
    .map(([f]) => f);
  check(`${name} is sent${where.length ? ` (${where.join(", ")})` : " — nobody sends it: send it or drop it from events.ts"}`, where.length > 0);
}
const route = fs.readFileSync(path.join(ROOT, "src/app/api/analytics/event/route.ts"), "utf8");
check("the server takes its list from events.ts", /isAnalyticsEvent\(body\.event\)/.test(route) && !/ALLOWED_EVENTS/.test(route));

console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);
