"use client";

import Link from "next/link";
import Image from "@/components/ui/Image";
import type { BlogPost } from "@/lib/types";
import type { Locale } from "@/lib/i18n/locale";
import { ukBlogCategory, ukReadTime } from "@/lib/i18n/catalog-uk";
import { useLocale } from "@/lib/context/locale-context";

/**
 * One article in the Journal grid and under a post ("Keep reading") — G2-28,
 * journal variant А. A large photo with no frame or card surface, like the
 * Browse cards of the redesign, and the text under it: "Category · N min
 * read", the title, two lines of the excerpt, the date.
 *
 * `compact` drops the excerpt and the date: for the sideways rail under a post,
 * where the card is narrow and the reader has already chosen to read on.
 */
type CardPost = Pick<BlogPost, "slug" | "title" | "excerpt" | "category" | "readTime" | "coverImageUrl" | "publishedAt">;

/** "December 10, 2026" / "10 грудня 2026 р." */
export function formatJournalDate(iso: string, locale: Locale = "en") {
  try {
    return new Date(iso).toLocaleDateString(locale === "uk" ? "uk-UA" : "en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return "";
  }
}

/** A post's date in the reader's language. */
export function JournalDate({ iso }: { iso: string }) {
  return <>{formatJournalDate(iso, useLocale().locale)}</>;
}

/** "5 min read" / "5 хв читання". */
export function ReadTime({ value }: { value: string }) {
  return <>{useLocale().locale === "uk" ? `${ukReadTime(value)} читання` : `${value} read`}</>;
}

/** A Journal category in the reader's language. */
export function BlogCategoryName({ name }: { name: string }) {
  return <>{useLocale().locale === "uk" ? ukBlogCategory(name) : name}</>;
}

export function JournalMeta({ category, readTime, className = "" }: { category: string; readTime: string; className?: string }) {
  return (
    <p className={`flex items-center gap-1.5 text-[13px] text-[var(--foreground-muted)] ${className}`}>
      {category && <span><BlogCategoryName name={category} /></span>}
      {category && readTime && <span aria-hidden="true">·</span>}
      {readTime && <span><ReadTime value={readTime} /></span>}
    </p>
  );
}

export default function JournalCard({
  post,
  compact = false,
  sizes = "(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw",
}: {
  post: CardPost;
  compact?: boolean;
  sizes?: string;
}) {
  return (
    <Link href={`/blog/${post.slug}`} className="group flex flex-col min-w-0">
      <div className="img-zoom relative aspect-[4/3] overflow-hidden rounded-2xl bg-[var(--surface)] max-md:rounded-[18px]">
        {post.coverImageUrl && (
          <Image src={post.coverImageUrl} alt={post.title} fill sizes={sizes} className="object-cover" />
        )}
      </div>
      <JournalMeta category={post.category} readTime={post.readTime} className="mt-3" />
      <h3 className="mt-1 text-[18px] leading-[1.3] font-semibold tracking-[-0.01em] text-[var(--foreground)] transition-opacity duration-200 group-hover:opacity-70 max-md:text-[17px]">
        {post.title}
      </h3>
      {!compact && post.excerpt && (
        <p className="mt-1.5 text-[14px] leading-[1.5] text-[var(--foreground-muted)] line-clamp-2">{post.excerpt}</p>
      )}
      {!compact && post.publishedAt && (
        <p className="mt-2 text-[13px] text-[var(--foreground-subtle)]"><JournalDate iso={post.publishedAt} /></p>
      )}
    </Link>
  );
}
