import type { SupabaseClient } from "@supabase/supabase-js";

// ──────────────────────────────────────────────────────────────────────────
// Numbers for /goo-studio/analytics (G2-58).
//
// countInDb() asks the database function goo_analytics_report (migration 037)
// for everything in one request. countFromRows() is the old way — read the
// raw rows 1000 at a time and count in Node — kept only for a database where
// 037 has not been applied yet; the route uses it when the function is
// missing. Both return the same Counts, and toReport() turns Counts into the
// response the screen reads, so the two paths cannot drift apart in shape.
//
// Everything keyed on session_id counts sessions, not people: the tracker
// starts a new session after 30 minutes idle.
//
// No runtime imports on purpose: scripts/db-speed/analytics-compare.mjs loads
// this file directly to check that both paths give the same numbers.
// ──────────────────────────────────────────────────────────────────────────

export type Range = "24h" | "7d" | "30d" | "90d";
export const RANGES: readonly Range[] = ["24h", "7d", "30d", "90d"];

const HOUR_MS = 3_600_000;
const DAY_MS  = 86_400_000;

const RANGE_MS: Record<Range, number> = { "24h": DAY_MS, "7d": 7 * DAY_MS, "30d": 30 * DAY_MS, "90d": 90 * DAY_MS };
const BUCKETS: Record<Range, number> = { "24h": 24, "7d": 7, "30d": 30, "90d": 90 };

/** The time spans of one report, fixed once so every read covers the same rows. */
export interface Window {
  range: Range;
  now: number;
  /** Range start, inclusive (ISO). */
  since: string;
  /** Range end, exclusive (ISO): rows written while the report is counted stay out. */
  until: string;
  /** Start of the previous range of the same length — for the comparison delta. */
  prevSince: string;
  hourly: boolean;
  /** Chart buckets: whole UTC hours / days ending with the current one. */
  buckets: string[];
  /** Stylist usage is stored per UTC day: 24h shows today, longer ranges the chart's days. */
  stylistSinceDate: string;
}

export function makeWindow(range: Range, now: number): Window {
  const hourly = range === "24h";
  const stepMs = hourly ? HOUR_MS : DAY_MS;
  const buckets: string[] = [];
  // The partial bucket at the start of the rolling window is not drawn.
  for (let i = BUCKETS[range] - 1; i >= 0; i--) {
    buckets.push(bucketKey(new Date(now - i * stepMs).toISOString(), hourly ? "hour" : "day"));
  }
  return {
    range,
    now,
    since:     new Date(now - RANGE_MS[range]).toISOString(),
    until:     new Date(now + 1).toISOString(),
    prevSince: new Date(now - 2 * RANGE_MS[range]).toISOString(),
    hourly,
    buckets,
    stylistSinceDate: hourly ? bucketKey(new Date(now).toISOString(), "day") : buckets[0],
  };
}

function bucketKey(ts: string, size: "hour" | "day"): string {
  const d = new Date(ts);
  const day = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
  return size === "hour" ? `${day}T${String(d.getUTCHours()).padStart(2, "0")}:00` : day;
}

export interface KeyCount { key: string; count: number }

/** What both counting paths produce. */
export interface Counts {
  /** More rows matched than the old path reads; the oldest were left out. Never set by the database path. */
  truncated: boolean;
  pageViews: number;
  sessions: number;
  signedInUsers: number;
  avgLoadMs: number | null;
  p75LoadMs: number | null;
  prevSessions: number;
  onlineNow: number;
  timeseries: Array<{ bucket: string; views: number; sessions: number }>;
  topPages: Array<{ path: string; views: number; avgLoadMs: number | null }>;
  topProducts: KeyCount[];
  topOutfits: KeyCount[];
  referrers: KeyCount[];
  utmSources: KeyCount[];
  devices: KeyCount[];
  browsers: KeyCount[];
  countries: KeyCount[];
  /** p75 per metric, only metrics that have samples. */
  vitals: Array<{ metric: string; p75: number; samples: number }>;
  /** Every event name in the range, most frequent first. */
  events: Array<{ event: string; count: number }>;
  productSessions: number;
  saveSessions: number;
  generateSessions: number;
  sessionWindows: { last24h: number; last7d: number; last30d: number };
  /** Search queries as sent, with how often and when last; toReport() normalises them. */
  searchQueries: Array<{ query: string; count: number; last: string }>;
  /** Page views per UTC hour, keyed "YYYY-MM-DDTHH"; toReport() puts them on the Kyiv weekday × hour map. */
  viewsByHour: Record<string, number>;
}

// ── Path 1: the database counts (migration 037) ─────────────────────────────

/** Error codes for "no such function": PostgREST's schema cache, and Postgres itself. */
const MISSING_FUNCTION = new Set(["PGRST202", "42883"]);

/**
 * One request. Returns null when the database has no goo_analytics_report
 * yet (037 not applied) — the caller then counts from rows.
 */
export async function countInDb(sb: SupabaseClient, w: Window, signal?: AbortSignal): Promise<Counts | null> {
  let call = sb.rpc("goo_analytics_report", {
    p_since: w.since,
    p_until: w.until,
    p_prev_since: w.prevSince,
    p_now: new Date(w.now).toISOString(),
    p_hourly: w.hourly,
  });
  if (signal) call = call.abortSignal(signal);
  const { data, error } = await call;
  if (error) {
    if (error.code && MISSING_FUNCTION.has(error.code)) return null;
    throw new Error(error.message);
  }
  const d = data as Omit<Counts, "truncated" | KeyCountField> & { tops: Partial<Record<KeyCountField, KeyCount[]>> };
  const tops = d.tops ?? {};
  return {
    truncated: false,
    pageViews: d.pageViews,
    sessions: d.sessions,
    signedInUsers: d.signedInUsers,
    avgLoadMs: d.avgLoadMs,
    p75LoadMs: d.p75LoadMs,
    prevSessions: d.prevSessions,
    onlineNow: d.onlineNow,
    timeseries: d.timeseries,
    topPages: d.topPages,
    topProducts: tops.topProducts ?? [],
    topOutfits:  tops.topOutfits ?? [],
    referrers:   tops.referrers ?? [],
    utmSources:  tops.utmSources ?? [],
    devices:     tops.devices ?? [],
    browsers:    tops.browsers ?? [],
    countries:   tops.countries ?? [],
    vitals: d.vitals,
    events: d.events,
    productSessions: d.productSessions,
    saveSessions: d.saveSessions,
    generateSessions: d.generateSessions,
    sessionWindows: d.sessionWindows,
    searchQueries: d.searchQueries,
    viewsByHour: d.viewsByHour ?? {},
  };
}

type KeyCountField = "topProducts" | "topOutfits" | "referrers" | "utmSources" | "devices" | "browsers" | "countries";

// ── Path 2: read rows and count in Node (before 037) ────────────────────────
// PostgREST answers any request with at most PGRST_DB_MAX_ROWS rows (1000
// unless the server raises it), so tables are read page by page on a keyset
// (ts, id) newest first: each page asks for the rows after the last one it got.

const PAGE_SIZE = 1000;
/** Past this many rows only the newest are read, and the response says so. */
const MAX_ROWS = 200_000;

type PageResponse<T> = { data: T[] | null; error: { message: string } | null };
interface ReadResult<T> { rows: T[]; truncated: boolean; error: string | null }

/** A value inside a PostgREST `or` filter, quoted so its dots and colons stay literal. */
export const orValue = (v: string | number) => `"${String(v).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

/**
 * Reads every row of a query, MAX_ROWS at most. `page(last)` must order the
 * rows newest first on a unique key and return only the rows after `last`.
 */
export async function readAll<T>(
  page: (last: T | null) => PromiseLike<PageResponse<T>>,
  signal?: AbortSignal,
): Promise<ReadResult<T>> {
  const rows: T[] = [];
  let last: T | null = null;
  // The server may cap a page below PAGE_SIZE: the biggest page seen is its size.
  let step = 0;
  for (;;) {
    if (signal?.aborted) return { rows: [], truncated: false, error: "request aborted" };
    const res = await page(last);
    if (res.error) return { rows: [], truncated: false, error: res.error.message };
    const data = res.data ?? [];
    if (data.length === 0) return { rows, truncated: false, error: null };
    step = Math.max(step, data.length);
    for (const row of data) rows.push(row);
    if (rows.length >= MAX_ROWS) return { rows: rows.slice(0, MAX_ROWS), truncated: true, error: null };
    if (data.length < step) return { rows, truncated: false, error: null };
    last = data[data.length - 1];
  }
}

interface PageViewRow {
  ts: string;
  session_id: string;
  user_id: string | null;
  path: string;
  referrer: string | null;
  utm_source: string | null;
  country: string | null;
  device: string | null;
  browser: string | null;
  load_ms: number | null;
}

/** The referrer's host without "www."; no referrer or an unparsable one is "direct". */
export function referrerHost(ref: string | null): string {
  if (!ref) return "direct";
  try {
    return new URL(ref).hostname.replace(/^www\./, "");
  } catch {
    return "direct";
  }
}

/** p75 as the screen has always shown it: the element at floor(0.75·n) of the sorted values. */
function percentile(values: number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

/** Counts per key (null keys skipped), most first; ties keep first-seen order (rows are newest first). */
function countBy(keys: Iterable<string | null>, n?: number): KeyCount[] {
  const m = new Map<string, number>();
  for (const k of keys) if (k !== null) m.set(k, (m.get(k) ?? 0) + 1);
  const list = Array.from(m, ([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count);
  return n === undefined ? list : list.slice(0, n);
}

/** Throws when a read fails: zeros from a failed read would pass for "no traffic". */
export async function countFromRows(sb: SupabaseClient, w: Window, signal?: AbortSignal): Promise<Counts> {
  type Keyed = { ts: string; id: number | string };
  const newestFirst = <T>(table: string, columns: string, from: string, to: string) => {
    const select = [...new Set([...columns.split(","), "ts", "id"])].join(",");
    return (last: (T & Keyed) | null) => {
      let query = sb.from(table).select(select).gte("ts", from).lt("ts", to);
      if (last) {
        query = query.or(`ts.lt.${orValue(last.ts)},and(ts.eq.${orValue(last.ts)},id.lt.${orValue(last.id)})`);
      }
      return query
        .order("ts", { ascending: false })
        .order("id", { ascending: false })
        .limit(PAGE_SIZE) as unknown as PromiseLike<PageResponse<T & Keyed>>;
    };
  };

  const { now, since, until, prevSince } = w;
  const fiveMinAgo = new Date(now - 5 * 60_000).toISOString();
  const monthAgo = new Date(now - 30 * DAY_MS).toISOString();
  // A 30d or 90d range already holds the last 30 days.
  const reuseMonth = w.range === "30d" || w.range === "90d";
  const [pvR, pvPrevR, wvR, evR, onlineR, monthR] = await Promise.all([
    readAll(newestFirst<PageViewRow>(
      "page_views", "ts,session_id,user_id,path,referrer,utm_source,country,device,browser,load_ms", since, until,
    ), signal),
    readAll(newestFirst<{ session_id: string }>("page_views", "session_id", prevSince, since), signal),
    readAll(newestFirst<{ metric: string; value: number }>("web_vitals", "metric,value", since, until), signal),
    readAll(newestFirst<{ session_id: string; event: string; props: Record<string, unknown> | null }>(
      "analytics_events", "session_id,event,props", since, until,
    ), signal),
    readAll(newestFirst<{ session_id: string }>("page_views", "session_id", fiveMinAgo, until), signal),
    reuseMonth ? Promise.resolve(null) : readAll(newestFirst<{ ts: string; session_id: string }>("page_views", "ts,session_id", monthAgo, until), signal),
  ]);
  const reads: [string, ReadResult<unknown> | null][] = [
    ["page_views", pvR], ["page_views (previous period)", pvPrevR], ["web_vitals", wvR],
    ["analytics_events", evR], ["page_views (online now)", onlineR], ["page_views (last 30 days)", monthR],
  ];
  for (const [label, r] of reads) if (r?.error) throw new Error(`Could not read ${label}: ${r.error}`);

  const pageViews = pvR.rows;
  const events = evR.rows;
  const monthViews = monthR ? monthR.rows : pageViews.filter((pv) => now - Date.parse(pv.ts) <= 30 * DAY_MS);
  const loads = pageViews.map((r) => r.load_ms).filter((v): v is number => typeof v === "number");

  // Chart buckets.
  const series = new Map<string, { views: number; sessions: Set<string> }>();
  for (const pv of pageViews) {
    const k = bucketKey(pv.ts, w.hourly ? "hour" : "day");
    const b = series.get(k) ?? { views: 0, sessions: new Set<string>() };
    b.views++;
    b.sessions.add(pv.session_id);
    series.set(k, b);
  }

  // Top pages with their average load.
  const pages = new Map<string, { count: number; loadSum: number; loadN: number }>();
  for (const pv of pageViews) {
    const row = pages.get(pv.path) ?? { count: 0, loadSum: 0, loadN: 0 };
    row.count++;
    if (typeof pv.load_ms === "number") { row.loadSum += pv.load_ms; row.loadN++; }
    pages.set(pv.path, row);
  }

  // Web Vitals p75 per metric.
  const vitalsBy = new Map<string, number[]>();
  for (const v of wvR.rows) {
    const arr = vitalsBy.get(v.metric) ?? [];
    arr.push(v.value);
    vitalsBy.set(v.metric, arr);
  }

  // Search queries, as sent, newest first.
  const queries = new Map<string, { count: number; last: string }>();
  for (const e of events) {
    if (e.event !== "search" || typeof e.props?.query !== "string") continue;
    const q = queries.get(e.props.query) ?? { count: 0, last: (e as unknown as Keyed).ts };
    q.count++;
    queries.set(e.props.query, q);
  }

  const viewsByHour: Record<string, number> = {};
  for (const pv of pageViews) {
    const h = new Date(pv.ts).toISOString().slice(0, 13);
    viewsByHour[h] = (viewsByHour[h] ?? 0) + 1;
  }

  const sessionsOf = <T extends { session_id: string }>(rows: T[], keep: (r: T) => boolean = () => true) =>
    new Set(rows.filter(keep).map((r) => r.session_id)).size;

  return {
    truncated: reads.some(([, r]) => r?.truncated),
    pageViews: pageViews.length,
    sessions: sessionsOf(pageViews),
    signedInUsers: new Set(pageViews.filter((r) => r.user_id).map((r) => r.user_id)).size,
    avgLoadMs: loads.length ? Math.round(loads.reduce((s, v) => s + v, 0) / loads.length) : null,
    p75LoadMs: percentile(loads, 75),
    prevSessions: sessionsOf(pvPrevR.rows),
    onlineNow: sessionsOf(onlineR.rows),
    timeseries: Array.from(series, ([bucket, b]) => ({ bucket, views: b.views, sessions: b.sessions.size })),
    topPages: Array.from(pages, ([path, v]) => ({ path, views: v.count, avgLoadMs: v.loadN ? Math.round(v.loadSum / v.loadN) : null }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 15),
    topProducts: countBy(pageViews.map((pv) => /^\/product\/([^/?#]+)/.exec(pv.path)?.[1] ?? null), 10),
    topOutfits:  countBy(pageViews.map((pv) => /^\/outfit\/([^/?#]+)/.exec(pv.path)?.[1] ?? null), 10),
    referrers:   countBy(pageViews.map((pv) => referrerHost(pv.referrer) || null), 10),
    utmSources:  countBy(pageViews.map((pv) => pv.utm_source || null), 10),
    devices:     countBy(pageViews.map((pv) => pv.device ?? "unknown"), 5),
    browsers:    countBy(pageViews.map((pv) => pv.browser ?? "unknown"), 5),
    countries:   countBy(pageViews.map((pv) => pv.country ?? "Unknown"), 10),
    vitals: Array.from(vitalsBy, ([metric, samples]) => ({ metric, p75: percentile(samples, 75)!, samples: samples.length })),
    events: countBy(events.map((e) => e.event)).map(({ key, count }) => ({ event: key, count })),
    productSessions: sessionsOf(pageViews, (pv) => /^\/product\//.test(pv.path)),
    saveSessions: sessionsOf(events, (e) => e.event === "save_outfit"),
    generateSessions: sessionsOf(events, (e) => e.event === "generate_success"),
    sessionWindows: {
      last24h: sessionsOf(monthViews, (pv) => now - Date.parse(pv.ts) <= DAY_MS),
      last7d:  sessionsOf(monthViews, (pv) => now - Date.parse(pv.ts) <= 7 * DAY_MS),
      last30d: sessionsOf(monthViews),
    },
    searchQueries: Array.from(queries, ([query, q]) => ({ query, count: q.count, last: q.last })),
    viewsByHour,
  };
}

// ── Counts → the screen's response ──────────────────────────────────────────

// The site sends these only since G2-92 (December 2026). In a period with
// none of them at all, their zero means "not measured", not "nobody did it".
const NOT_YET_SENT = new Set(["save_outfit", "generate_success", "generate_error"]);

/** Everything but the product/outfit names, which the route looks up for the top lists. */
export function toReport(c: Counts, w: Window) {
  const series = new Map(c.timeseries.map((t) => [t.bucket, t]));
  const timeseries = w.buckets.map((b) => ({ bucket: b, views: series.get(b)?.views ?? 0, sessions: series.get(b)?.sessions ?? 0 }));

  const eventCount = new Map(c.events.map((e) => [e.event, e.count]));
  const isTracked = (event: string) => !NOT_YET_SENT.has(event) || eventCount.has(event);

  const vitalsBy = new Map(c.vitals.map((v) => [v.metric, v]));
  const vitals = ["LCP", "INP", "CLS", "FCP", "TTFB"].map((metric) => ({
    metric,
    p75: vitalsBy.get(metric)?.p75 ?? null,
    samples: vitalsBy.get(metric)?.samples ?? 0,
  }));

  // Same query in another case or with spaces around is one query.
  const terms = new Map<string, { count: number; last: string }>();
  for (const q of c.searchQueries) {
    const key = q.query.trim().toLowerCase();
    if (!key) continue;
    const t = terms.get(key) ?? { count: 0, last: q.last };
    t.count += q.count;
    if (Date.parse(q.last) > Date.parse(t.last)) t.last = q.last;
    terms.set(key, t);
  }
  const searchTerms = Array.from(terms, ([key, t]) => ({ key, count: t.count, last: Date.parse(t.last) }))
    .sort((a, b) => b.count - a.count || b.last - a.last)
    .slice(0, 10)
    .map(({ key, count }) => ({ key, count }));

  // Kyiv weekday (0 = Mon) × hour. Intl handles DST.
  const kyiv = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Kyiv", weekday: "short", hour: "numeric", hour12: false });
  const WD: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
  const heatmap: number[][] = Array.from({ length: 7 }, () => Array(24).fill(0));
  for (const [hour, count] of Object.entries(c.viewsByHour)) {
    const parts = kyiv.formatToParts(new Date(`${hour}:00:00Z`));
    const wd = WD[parts.find((p) => p.type === "weekday")?.value ?? "Mon"] ?? 0;
    heatmap[wd][Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24] += count;
  }

  return {
    range: w.range,
    truncated: c.truncated,
    summary: {
      pageViews: c.pageViews,
      sessions: c.sessions,
      signedInUsers: c.signedInUsers,
      avgLoadMs: c.avgLoadMs,
      p75LoadMs: c.p75LoadMs,
      sessionsDelta: c.prevSessions === 0
        ? (c.sessions > 0 ? 100 : 0)
        : Math.round(((c.sessions - c.prevSessions) / c.prevSessions) * 100),
      onlineNow: c.onlineNow,
    },
    timeseries,
    topPages: c.topPages,
    referrers: c.referrers,
    utmSources: c.utmSources,
    devices: c.devices,
    browsers: c.browsers,
    countries: c.countries,
    searchTerms,
    vitals,
    funnel: [
      { step: "Visited site",   sessions: c.sessions,         tracked: true },
      { step: "Viewed product", sessions: c.productSessions,  tracked: true },
      { step: "Saved outfit",   sessions: c.saveSessions,     tracked: isTracked("save_outfit") },
      { step: "Generated look", sessions: c.generateSessions, tracked: isTracked("generate_success") },
    ],
    sessionWindows: c.sessionWindows,
    heatmap,
    events: c.events,
    imageUsage: {
      imageGenerations: eventCount.get("generate_success") ?? 0,
      imageGenerationErrors: eventCount.get("generate_error") ?? 0,
      imageGenerationsTracked: isTracked("generate_success") || isTracked("generate_error"),
    },
  };
}
