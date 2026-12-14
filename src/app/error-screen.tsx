"use client";

/**
 * The error screen of error.tsx and global-error.tsx (G2-161): one look and
 * one behaviour for an error inside a page and for one in the root layout.
 */

import { startTransition, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { defineDict } from "@/lib/i18n/locale";
import { useDict } from "@/lib/context/locale-context";
import { useHydrated } from "@/lib/hooks/useHydrated";
import { isChunkLoadError, reloadOnceForChunkError } from "@/lib/chunk-recovery";

const dict = defineDict({
  en: {
    title: "Something went wrong",
    text: "An unexpected error occurred. It's on us — try again, or head back to the homepage.",
    offlineTitle: "No connection",
    offlineText: "The page couldn't load — check your internet connection and try again.",
    retry: "Try again",
    home: "Back to home",
  },
  uk: {
    title: "Щось пішло не так",
    text: "Сталася неочікувана помилка. Це наша провина — спробуйте ще раз або поверніться на головну.",
    offlineTitle: "Немає зв'язку",
    offlineText: "Сторінка не завантажилася — перевірте з'єднання з інтернетом і спробуйте ще раз.",
    retry: "Спробувати ще раз",
    home: "На головну",
  },
});

/**
 * Errors that come from a lost connection rather than from our code: a
 * client chunk that failed to download (the usual case — click a link while
 * offline, G2-140) or a fetch that never reached the server.
 */
function isNetworkError(error: Error): boolean {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  const text = `${error.name} ${error.message}`;
  return /ChunkLoadError|Loading (CSS )?chunk|Failed to load chunk|Failed to fetch|NetworkError|Load failed|ERR_INTERNET_DISCONNECTED/i.test(text);
}

export default function ErrorScreen({
  error,
  reset,
  // global-error.tsx: the root layout failed. Its router may be what broke, so
  // "home" is a plain link and "try again" a full reload.
  rootLayout = false,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  rootLayout?: boolean;
}) {
  const t = useDict(dict);
  const router = useRouter();
  // navigator is unknown on the server: decide only after hydration, so the
  // first client render matches the HTML (G2-69).
  const hydrated = useHydrated();
  const network = hydrated && isNetworkError(error);

  // A piece of another build (deploy, G2-161): reload once by ourselves,
  // before the visitor even reads the screen. A second time — the screen.
  const [reloading, setReloading] = useState(false);
  useEffect(() => {
    console.error("[app-error]", error);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isChunkLoadError(error) && reloadOnceForChunkError()) setReloading(true);
  }, [error]);

  // `reset` alone re-renders the same broken tree: the browser runtime keeps
  // the failed chunk download and the router keeps the same page data, so
  // after the connection comes back the page stays broken (G2-140).
  function retry() {
    if (isNetworkError(error) || rootLayout) {
      // Still offline: reloading would only swap our page for the browser's
      // "no internet" screen. The text already asks to check the connection.
      if (!navigator.onLine) return;
      // A failed chunk is cached for the life of the page — only a real
      // reload downloads it again. The address is already the target page.
      // global-error.tsx (rootLayout) reloads too: the root layout itself
      // failed, and re-rendering it in place rarely helps.
      window.location.reload();
      return;
    }
    // Anything else: fetch fresh page data from the server, then re-render.
    startTransition(() => {
      router.refresh();
      reset();
    });
  }

  // A reload is under way: an empty page of the same colour instead of a
  // screen that blinks for a moment.
  if (reloading) return <div className="min-h-[70vh] bg-[var(--background)]" />;

  const homeClass =
    "px-6 py-3 rounded-full border border-[var(--foreground)]/20 text-[var(--foreground)] text-sm font-semibold hover:bg-[var(--foreground)]/5 transition-colors max-md:inline-flex max-md:h-11 max-md:items-center max-md:px-4 max-md:py-0 max-md:border-0 max-md:text-[15px] max-md:font-normal";

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center px-6 text-center bg-[var(--background)]">
      {/* Phones: a soft round warning sign instead of the wordmark (mockup v2). */}
      <span aria-hidden="true" className="md:hidden flex h-16 w-16 items-center justify-center rounded-full bg-[var(--fg-overlay-08)] text-[var(--foreground-muted)]">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 8v5M12 16.5v.01" />
          <circle cx="12" cy="12" r="8.5" />
        </svg>
      </span>
      <p
        className="text-[56px] md:text-[80px] font-extrabold tracking-[0.18em] text-[var(--foreground)] leading-none max-md:hidden"
        style={{ fontFamily: "var(--font-poppins), sans-serif" }}
      >
        GOO
      </p>
      <h1 className="mt-6 text-xl md:text-2xl font-semibold text-[var(--foreground)] max-md:mt-[18px] max-md:text-[22px]">
        {network ? t.offlineTitle : t.title}
      </h1>
      <p className="mt-3 max-w-md text-sm text-[var(--foreground-muted)] max-md:mt-2 max-md:text-[15px] max-md:leading-[1.5]">
        {network ? t.offlineText : t.text}
      </p>
      {/* Phones (mockup v2): one filled pill, the other action as plain text under it. */}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3 max-md:mt-6 max-md:flex-col max-md:gap-1.5">
        <button
          onClick={retry}
          className="px-6 py-3 rounded-full bg-[var(--foreground)] text-[var(--background)] text-sm font-semibold hover:opacity-80 transition-opacity max-md:inline-flex max-md:h-12 max-md:items-center max-md:py-0 max-md:text-[15px]"
        >
          {t.retry}
        </button>
        {rootLayout ? (
          // eslint-disable-next-line @next/next/no-html-link-for-pages
          <a href="/" className={homeClass}>
            {t.home}
          </a>
        ) : (
          <Link href="/" className={homeClass}>
            {t.home}
          </Link>
        )}
      </div>
    </div>
  );
}
