"use client";

/**
 * The cards of a catalogue query, fetched from /api/products/list a chunk at a
 * time as a page needs them (G2-56). /browse asks for its current page and the
 * ones "Show more" appended; the builder for as many as its grid has scrolled
 * to.
 *
 * Chunks are kept for the tab, by query: paging back, or Back from a piece's
 * page, shows what was there at once. While a new query is on its way the
 * cards of the last one stay on screen, so typing in the search box does not
 * flash an empty grid between letters.
 *
 * Every answer names the catalogue `version` it comes from. The chunks of one
 * query are all of one version: a chunk of a newer catalogue drops the older
 * ones, which are fetched again, and a chunk of an older one is fetched again
 * itself. So a card a studio save moved between two pages is neither shown
 * twice nor skipped.
 */
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { MAX_PAGE, queryParams, type CatalogueItem, type CataloguePage, type CatalogueQuery } from "./query";

/** How long fetched chunks are shown without asking again. */
const FRESH_MS = 5 * 60_000;
/** Queries kept for the tab. */
const KEEP_QUERIES = 40;

interface Entry {
  at: number;
  /** The catalogue version of every chunk held; null before the first. */
  version: number | null;
  total: number | null;
  brands: string[] | null;
  chunks: Map<number, CatalogueItem[]>;
  /** Chunk indexes on their way. */
  loading: Set<number>;
  brandsLoading: boolean;
  failed: boolean;
  /** Moves on whenever chunks are dropped, so the page asks for them again. */
  epoch: number;
}

const entries = new Map<string, Entry>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
/** Server answers already put in the tab's chunks: each goes in once. */
const seeded = new Set<string>();

function newEntry(): Entry {
  return {
    at: Date.now(), version: null, total: null, brands: null, chunks: new Map(),
    loading: new Set(), brandsLoading: false, failed: false, epoch: 0,
  };
}

function entryFor(key: string): Entry {
  let e = entries.get(key);
  if (e && Date.now() - e.at > FRESH_MS && e.loading.size === 0) {
    entries.delete(key);
    e = undefined;
  }
  if (!e) {
    e = newEntry();
    entries.set(key, e);
    if (entries.size > KEEP_QUERIES) entries.delete(entries.keys().next().value as string);
  }
  return e;
}

/**
 * A page's cards as `count` chunks from `offset`; past the end they are empty.
 * False when the page is of an older catalogue than the chunks held, and was
 * not kept.
 */
function store(e: Entry, chunk: number, offset: number, count: number, page: CataloguePage): boolean {
  if (e.version !== null && page.version < e.version) return false;
  if (e.version !== null && page.version > e.version) {
    // A newer catalogue: what is held may have moved. Fetched again.
    e.chunks.clear();
    e.brands = null;
    e.at = Date.now();
    e.epoch++;
  }
  e.version = page.version;
  e.total = page.total;
  if (page.brands) e.brands = page.brands;
  for (let i = 0; i < count; i++) {
    e.chunks.set(offset / chunk + i, page.items.slice(i * chunk, (i + 1) * chunk));
  }
  return true;
}

/** The address and body that ask for one query's cards. */
function request(query: CatalogueQuery, liked: string[] | null, version: number | null, offset: number, limit: number, facets: boolean) {
  const params = queryParams(query);
  params.set("offset", String(offset));
  params.set("limit", String(limit));
  if (facets) params.set("facets", "1");
  // The version held: a page cached for another one is not served for it.
  if (version !== null) params.set("v", String(version));
  if (!liked) return fetch(`/api/products/list?${params}`);
  return fetch("/api/products/list", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: params.toString(), liked }),
  });
}

function load(key: string, query: CatalogueQuery, liked: string[] | null, chunk: number, from: number, to: number, facets: boolean) {
  const e = entryFor(key);
  // A failed query waits for "Try again" (`retry`).
  if (e.failed) return;
  const wanted: number[] = [];
  for (let c = from; c <= to; c++) if (!e.chunks.has(c) && !e.loading.has(c)) wanted.push(c);
  const needBrands = facets && !e.brands && !e.brandsLoading;
  if (!wanted.length && !needBrands) return;
  if (!wanted.length) wanted.push(from);

  // Contiguous runs, each one request (at most MAX_PAGE cards).
  const perRequest = Math.max(1, Math.floor(MAX_PAGE / chunk));
  const runs: number[][] = [];
  for (const c of wanted) {
    const run = runs[runs.length - 1];
    if (run && c === run[run.length - 1] + 1 && run.length < perRequest) run.push(c);
    else runs.push([c]);
  }
  runs.forEach((run, i) => {
    const withBrands = needBrands && i === 0;
    if (withBrands) e.brandsLoading = true;
    run.forEach((c) => e.loading.add(c));
    request(query, liked, e.version, run[0] * chunk, run.length * chunk, withBrands)
      .then((r) => {
        if (!r.ok) throw new Error(`products ${r.status}`);
        return r.json() as Promise<CataloguePage>;
      })
      .then((page) => {
        if (!Array.isArray(page?.items)) throw new Error("products: not a page");
        // An older catalogue than the one held: asked again, for this version.
        if (!store(e, chunk, run[0] * chunk, run.length, page)) e.epoch++;
        e.failed = false;
      })
      .catch(() => {
        e.failed = true;
      })
      .finally(() => {
        run.forEach((c) => e.loading.delete(c));
        if (withBrands) e.brandsLoading = false;
        notify();
      });
  });
}

export interface CataloguePagesOptions {
  /** Cards per chunk: the page's own page size. */
  chunk: number;
  /** The cards wanted: `start` up to, not including, `end`. */
  start: number;
  end: number;
  /** Also fetch the brands for the brand filter. */
  facets?: boolean;
  /** The visitor's likes, when the query is "liked only". */
  liked?: string[] | null;
  /** The server's own answer for this query (written into the page), from `offset`. */
  initial?: { query: CatalogueQuery; offset: number; page: CataloguePage } | null;
  /** Nothing is fetched while false (a list not on screen). */
  enabled?: boolean;
}

export interface CataloguePages {
  /** The cards from `start` to `end`, or the last ones shown while those load. */
  items: CatalogueItem[];
  /** The count for this query; null until it is known. */
  total: number | null;
  /** The count to print: this query's, or the last one shown while it loads. */
  shownTotal: number | null;
  /** The brands for this query's brand filter; null until they are known. */
  brands: string[] | null;
  /** Nothing to show yet. */
  loading: boolean;
  /** The cards on screen are not all this query's yet. */
  stale: boolean;
  /**
   * The last request failed. Cards already shown stay; the page says it next
   * to them and offers "Try again" (`retry`).
   */
  failed: boolean;
  retry: () => void;
}

/** One query's key: the query and, for "liked only", the likes. */
function keyOf(query: CatalogueQuery, liked: string[] | null): string {
  const base = queryParams(query).toString();
  return liked ? `${base}#liked=${liked.join(",")}` : base;
}

export function useCataloguePages(query: CatalogueQuery, options: CataloguePagesOptions): CataloguePages {
  const { chunk, start, end, facets = false, liked = null, initial = null, enabled = true } = options;
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const key = keyOf(query, liked);
  const initialKey = useMemo(() => (initial ? keyOf(initial.query, null) : null), [initial]);
  // The server's answer is used once: on this mount, and only if the tab has
  // not had it before. Back to a page Next kept in its cache brings the same
  // answer again, maybe minutes old; it is not put back in place of newer ones.
  const [initialStamp] = useState(() =>
    initial && initialKey ? `${initialKey}@${initial.page.version}/${initial.offset}/${initial.page.total}` : null,
  );
  const [initialUsable] = useState(() => (initialStamp ? !seeded.has(initialStamp) : false));

  useEffect(() => {
    listeners.add(rerender);
    return () => {
      listeners.delete(rerender);
    };
  }, []);

  useEffect(() => {
    if (!initialUsable || !initial || !initialKey || !initialStamp || seeded.has(initialStamp)) return;
    seeded.add(initialStamp);
    const e = entryFor(initialKey);
    if (e.version === null || e.version <= initial.page.version) {
      store(e, chunk, initial.offset, Math.max(1, Math.ceil(initial.page.items.length / chunk)), initial.page);
      notify();
    }
    // Once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const from = Math.floor(start / chunk);
  const entry = typeof window === "undefined" ? undefined : entries.get(key);
  const knownTotal = entry?.total ?? null;
  const lastChunk = Math.max(from, Math.ceil((knownTotal === null ? end : Math.min(end, knownTotal)) / chunk) - 1);
  const epoch = entry?.epoch ?? 0;

  useEffect(() => {
    if (!enabled) return;
    load(key, query, liked, chunk, from, lastChunk, facets);
    // `key` stands for `query` and `liked`; `epoch` moves when chunks are dropped.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, chunk, from, lastChunk, facets, enabled, epoch]);

  // What this query has: the tab's chunks, or the server's answer on the
  // first render (before the effect above has stored it).
  let total: number | null = null;
  let brands: string[] | null = null;
  let items: CatalogueItem[] | null = null;
  if (entry && entry.total !== null) {
    total = entry.total;
    brands = entry.brands;
    const parts: CatalogueItem[][] = [];
    for (let c = from; c <= lastChunk; c++) {
      const part = entry.chunks.get(c);
      if (!part) break;
      parts.push(part);
    }
    if (parts.length === lastChunk - from + 1) items = parts.flat().slice(start - from * chunk, end - from * chunk);
  } else if (initial && initialUsable && initialKey === key) {
    total = initial.page.total;
    brands = initial.page.brands ?? null;
    const at = start - initial.offset;
    const available = initial.page.items.length;
    if (at >= 0 && (Math.min(end, total) - initial.offset <= available)) {
      items = initial.page.items.slice(at, end - initial.offset);
    }
  }
  const lastShown = useRef<{ items: CatalogueItem[]; total: number | null } | null>(null);
  if (items) lastShown.current = { items, total };
  const previous = lastShown.current;

  const retry = useCallback(() => {
    const e = entries.get(key);
    if (e) e.failed = false;
    notify();
    load(key, query, liked, chunk, from, lastChunk, facets);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, chunk, from, lastChunk, facets]);

  const failed = !items && Boolean(entry?.failed);
  return {
    items: items ?? previous?.items ?? [],
    total,
    shownTotal: total ?? previous?.total ?? null,
    brands,
    loading: !items && !previous && !failed,
    stale: !items && Boolean(previous),
    failed,
    retry,
  };
}

/**
 * `value`, once it has held still for `ms` — for the search box, so a query
 * goes out when the visitor stops typing rather than on every letter. The
 * first value is there at once, so the first render matches the server's.
 */
export function useSettled<T>(value: T, ms = 250): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    if (Object.is(value, settled)) return;
    const id = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(id);
  }, [value, settled, ms]);
  return settled;
}
