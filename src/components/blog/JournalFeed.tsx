"use client";

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "@/components/ui/Image";
import JournalCard, { JournalDate, JournalMeta } from "@/components/blog/JournalCard";
import type { BlogPost } from "@/lib/types";
import { blogCategoryRank } from "@/lib/blog-categories";
import { defineDict, pluralUk } from "@/lib/i18n/locale";
import { ukBlogCategory } from "@/lib/i18n/catalog-uk";
import { useDict, useLocale } from "@/lib/context/locale-context";

/**
 * The Journal's feed and its filters.
 *
 * Filters are derived from the posts that exist, never from a hardcoded list:
 * `category` on `blog_posts` is free text, so a post tagged under an older
 * taxonomy would otherwise be filterable by nothing at all. Known categories
 * sort first (see `blogCategoryRank`), leftovers follow, and a category with no
 * posts never gets a chip.
 *
 * The active filter lives in the URL so a link can point at one — "here are our
 * announcements" — but it is written with `history.replaceState` rather than
 * `useSearchParams`. Reading search params in a client component would opt the
 * whole statically-rendered page into client rendering, and seeding state from
 * them would render "All" on the server and something else on the client, which
 * is exactly the hydration mismatch class the site is already fighting.
 */

type Props = { posts: BlogPost[] };

const ALL = "All";

function yearOf(iso: string): string {
  const y = new Date(iso).getFullYear();
  return Number.isFinite(y) ? String(y) : "";
}

/**
 * The filter in the URL, read as an external store rather than copied into state
 * by a mount effect. The server snapshot is "no filter", the client snapshot is
 * whatever the address bar says — which is how the two are allowed to differ
 * without a hydration mismatch. A plain string keeps the snapshot referentially
 * stable, so React has nothing to re-read on every render.
 */
const noopSubscribe = () => () => {};
/** JSON rather than a delimiter: category names contain spaces, so any
 *  separator cheap enough to type is one a category could also contain. */
const readUrlFilter = () => {
  const p = new URLSearchParams(window.location.search);
  return JSON.stringify([p.get("category") ?? ALL, p.get("year") ?? ALL]);
};
const noUrlFilter = () => JSON.stringify([ALL, ALL]);

/* G2-28: one soft chip at every width (§12.10) — 13px sentence case, no caps.
   36px on a phone with `after:` stretching the target to 44px, 40px on a laptop. */
const chipCls = (active: boolean) =>
  `relative shrink-0 inline-flex items-center h-10 px-4 rounded-full text-[13px] transition-colors duration-200 max-md:h-9 max-md:px-3.5 max-md:after:absolute max-md:after:inset-x-0 max-md:after:-inset-y-1 ${
    active
      ? "bg-[var(--foreground)] text-[var(--background)] font-semibold"
      : "bg-[var(--fg-overlay-08)] text-[var(--foreground)] hover:opacity-75"
  }`;
const countCls = "ml-1.5 opacity-60";

const dict = defineDict({
  en: {
    all: "All",
    year: "Year",
    posts: (n: number) => `${n} ${n === 1 ? "post" : "posts"}`,
    clear: "Clear filters",
    readStory: "Read the story →",
    moreStories: "More stories",
    emptyTitle: "Nothing here yet",
    emptyText: "No posts match this combination of filters.",
    clearAll: "Clear all filters",
  },
  uk: {
    all: "Усі",
    year: "Рік",
    posts: (n: number) => `${n} ${pluralUk(n, "допис", "дописи", "дописів")}`,
    clear: "Скинути фільтри",
    readStory: "Читати →",
    moreStories: "Більше історій",
    emptyTitle: "Тут поки нічого",
    emptyText: "Немає дописів для такого поєднання фільтрів.",
    clearAll: "Скинути всі фільтри",
  },
});

export default function JournalFeed({ posts }: Props) {
  const t = useDict(dict);
  const uk = useLocale().locale === "uk";
  // The URL seeds the filter; once the reader touches a chip their pick takes
  // over and the URL becomes an output rather than an input.
  const fromUrl = useSyncExternalStore(noopSubscribe, readUrlFilter, noUrlFilter);
  const [picked, setPicked] = useState<{ category: string; year: string } | null>(null);

  const [urlCategory, urlYear] = JSON.parse(fromUrl) as [string, string];
  const category = picked?.category ?? urlCategory;
  const year = picked?.year ?? urlYear;

  const syncUrl = useCallback((nextCategory: string, nextYear: string) => {
    const params = new URLSearchParams(window.location.search);
    if (nextCategory === ALL) params.delete("category");
    else params.set("category", nextCategory);
    if (nextYear === ALL) params.delete("year");
    else params.set("year", nextYear);
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, []);

  const pickCategory = (next: string) => {
    setPicked({ category: next, year });
    syncUrl(next, year);
  };
  const pickYear = (next: string) => {
    setPicked({ category, year: next });
    syncUrl(category, next);
  };
  const clearFilters = () => {
    setPicked({ category: ALL, year: ALL });
    syncUrl(ALL, ALL);
  };

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of posts) {
      const c = p.category?.trim();
      if (c) counts.set(c, (counts.get(c) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => blogCategoryRank(a[0]) - blogCategoryRank(b[0]) || a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, count }));
  }, [posts]);

  const years = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of posts) {
      const y = yearOf(p.publishedAt);
      if (y) counts.set(y, (counts.get(y) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => Number(b[0]) - Number(a[0]))
      .map(([name, count]) => ({ name, count }));
  }, [posts]);

  const filtered = useMemo(
    () =>
      posts.filter(
        (p) =>
          (category === ALL || p.category === category) &&
          (year === ALL || yearOf(p.publishedAt) === year)
      ),
    [posts, category, year]
  );

  const isFiltered = category !== ALL || year !== ALL;
  // The featured slot is the Journal's front door. Once a filter is on, the set
  // is a result list — a uniform grid reads better than one giant card plus two.
  const featured = isFiltered ? null : filtered[0];
  const rest = featured ? filtered.slice(1) : filtered;

  return (
    <>
      {/* ── Filters ──────────────────────────────────────────────────────── */}
      <div className="mb-8 md:mb-10 max-md:mb-4">
        {/* One scrolling row of chips on a phone (§12.1 п. 6), wrapped on a laptop. */}
        <div className="flex flex-wrap items-center gap-2 max-md:flex-nowrap max-md:overflow-x-auto max-md:no-scrollbar max-md:-mx-4 max-md:px-4 max-md:py-1 max-md:gap-1.5">
          <button onClick={() => pickCategory(ALL)} aria-pressed={category === ALL} className={chipCls(category === ALL)}>
            {t.all}
            <span className={countCls}>{posts.length}</span>
          </button>
          {categories.map((c) => (
            <button
              key={c.name}
              onClick={() => pickCategory(c.name)}
              aria-pressed={category === c.name}
              className={chipCls(category === c.name)}
            >
              {uk ? ukBlogCategory(c.name) : c.name}
              <span className={countCls}>{c.count}</span>
            </button>
          ))}
        </div>

        {/* A single year is not a filter, it is a fact — only offer the row
            once there is something to choose between. */}
        {years.length > 1 && (
          <div className="mt-2 flex flex-wrap items-center gap-2 max-md:mt-1 max-md:flex-nowrap max-md:overflow-x-auto max-md:no-scrollbar max-md:-mx-4 max-md:px-4 max-md:py-1 max-md:gap-1.5">
            <span className="shrink-0 mr-1 text-[13px] text-[var(--foreground-muted)]">{t.year}</span>
            <button onClick={() => pickYear(ALL)} aria-pressed={year === ALL} className={chipCls(year === ALL)}>
              {t.all}
            </button>
            {years.map((y) => (
              <button
                key={y.name}
                onClick={() => pickYear(y.name)}
                aria-pressed={year === y.name}
                className={chipCls(year === y.name)}
              >
                {y.name}
                <span className={countCls}>{y.count}</span>
              </button>
            ))}
          </div>
        )}

        {isFiltered && (
          <p className="mt-3 text-[13px] text-[var(--foreground-muted)]">
            {t.posts(filtered.length)}
            <button onClick={clearFilters} className="ml-3 text-[var(--foreground)] link-underline">
              {t.clear}
            </button>
          </p>
        )}
      </div>

      {/* ── Featured — the newest post, large (G2-28, variant А) ─────────── */}
      {/* A big frameless photo, like the Browse cards of the redesign. Laptop:
          photo on the left, text at its foot on the right. Phone: the photo
          full width, the text under it. */}
      {featured && (
        <Link
          href={`/blog/${featured.slug}`}
          className="group grid grid-cols-1 md:grid-cols-12 md:gap-10 md:items-end mb-14 max-md:mb-10"
        >
          <div className="img-zoom relative aspect-[4/3] overflow-hidden rounded-2xl bg-[var(--surface)] md:col-span-7 max-md:rounded-[18px]">
            {featured.coverImageUrl && (
              <Image
                src={featured.coverImageUrl}
                alt={featured.title}
                fill
                priority
                sizes="(max-width: 768px) 100vw, 58vw"
                className="object-cover"
              />
            )}
          </div>
          <div className="md:col-span-5 md:pb-2 max-md:mt-4">
            <JournalMeta category={featured.category} readTime={featured.readTime} />
            <h2 className="mt-2 text-[40px] leading-[1.1] font-semibold tracking-[-0.02em] text-[var(--foreground)] transition-opacity duration-200 group-hover:opacity-70 max-lg:text-[32px] max-md:mt-1.5 max-md:text-[24px] max-md:leading-[1.2]">
              {featured.title}
            </h2>
            {featured.excerpt && (
              <p className="mt-4 text-[17px] leading-[1.5] text-[var(--foreground-muted)] max-md:mt-2 max-md:text-[15px] max-md:line-clamp-3">
                {featured.excerpt}
              </p>
            )}
            <div className="mt-6 flex items-center gap-4 max-md:mt-3">
              <span className="text-[13px] text-[var(--foreground-subtle)]"><JournalDate iso={featured.publishedAt} /></span>
              <span className="text-[14px] font-semibold text-[var(--foreground)] max-md:hidden">{t.readStory}</span>
            </div>
          </div>
        </Link>
      )}

      {/* ── Grid ─────────────────────────────────────────────────────────── */}
      {rest.length > 0 && (
        <>
          {featured && (
            <h2 className="mb-5 text-[20px] font-semibold tracking-[-0.01em] text-[var(--foreground)] max-md:mb-4">
              {t.moreStories}
            </h2>
          )}
          {/* Phone: one column; tablet: two; laptop and wider: three. */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-12 max-md:gap-y-8">
            {rest.map((post) => (
              <JournalCard key={post.slug} post={post} />
            ))}
          </div>
        </>
      )}

      {filtered.length === 0 && (
        <div className="py-24 text-center bg-[var(--surface)] rounded-2xl border border-[var(--border)] max-md:py-12 max-md:px-6 max-md:border-0">
          <p className="text-xl font-semibold text-[var(--foreground)] mb-2 max-md:text-[19px]">{t.emptyTitle}</p>
          <p className="text-sm text-[var(--foreground-muted)] mb-4 max-md:text-[14px]">
            {t.emptyText}
          </p>
          <button onClick={clearFilters} className="text-xs text-[var(--foreground)] link-underline max-md:h-11 max-md:px-5 max-md:rounded-full max-md:bg-[var(--foreground)] max-md:text-[var(--background)] max-md:text-[15px] max-md:font-semibold max-md:no-underline">
            {t.clearAll}
          </button>
        </div>
      )}
    </>
  );
}
