"use client";

import Link from "next/link";
import { useUser } from "@/components/auth/clerk-client";
import { useCategoryTree } from "@/lib/hooks/useCategoryTree";
import { subcategoryPath } from "@/lib/landing-paths";
import type { CategoryGroup } from "@/lib/categories";
import { defineDict } from "@/lib/i18n/locale";
import { useDict } from "@/lib/context/locale-context";

const DICT = defineDict({
  en: { menu: "Menu", categories: "Shop by category", allBrands: "All brands A–Z", signIn: "Sign in", signUp: "Sign up",
    canDo: "What GOO can do", aiStylist: "AI stylist", lookBuilder: "Outfit builder", lookImages: "Outfit images" },
  uk: { menu: "Меню", categories: "Категорії", allBrands: "Усі бренди A–Z", signIn: "Увійти", signUp: "Реєстрація",
    canDo: "Що вміє GOO", aiStylist: "AI-стиліст", lookBuilder: "Конструктор образів", lookImages: "Картинки образів" },
});

/** How many category tiles the menu shows (Давид 06.12: 12 tiles, 4 to a row). */
const TILES = 12;

/**
 * Twelve subcategories that cover the whole tree: the first of every group,
 * then the second of every group, and so on. A tree the admin panel has edited
 * still gives every group its turn, and a label is only ever linked under the
 * group that owns it, so no tile leads to a 404.
 */
export function menuCategories(tree: CategoryGroup[], limit = TILES): { href: string; label: string }[] {
  const out: { href: string; label: string }[] = [];
  const seen = new Set<string>();
  const longest = Math.max(0, ...tree.map((g) => g.items.length));
  for (let round = 0; round < longest && out.length < limit; round++) {
    for (const group of tree) {
      const item = group.items[round];
      if (!item || out.length >= limit) continue;
      const href = subcategoryPath(group.id, item.label, group.label);
      if (seen.has(href)) continue;
      seen.add(href);
      out.push({ href, label: item.label });
    }
  }
  return out;
}

interface MobileMenuProps {
  id: string;
  ref?: React.Ref<HTMLDivElement>;
  links: { href: string; label: string; active: boolean }[];
  /** `ov-scrim is-closing` while it plays its exit (useOverlayPresence). */
  className: string;
  onTransitionEnd: React.TransitionEventHandler;
  onClose: () => void;
}

/**
 * The phone menu under the header (G2-19): the site's sections, twelve
 * categories as tiles and the brand index. Mounted only while open, so the
 * category tree is fetched the first time someone opens it, not on every page.
 */
export default function MobileMenu({ id, ref, links, className, onTransitionEnd, onClose }: MobileMenuProps) {
  const t = useDict(DICT);
  const tree = useCategoryTree();
  const { isLoaded, isSignedIn } = useUser();
  const tiles = menuCategories(tree);

  return (
    <div
      id={id}
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label={t.menu}
      onTransitionEnd={onTransitionEnd}
      className={`${className} md:hidden fixed inset-x-0 top-14 bottom-0 z-[45] bg-[var(--background)] overflow-y-auto overscroll-contain`}
    >
      <div className="px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+24px)]">
        <ul className="flex flex-col">
          {links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                onClick={onClose}
                aria-current={link.active ? "page" : undefined}
                className={`h-14 -mx-1 px-4 rounded-2xl flex items-center justify-between text-[20px] tracking-[-0.01em] transition-colors ${
                  link.active
                    ? "bg-[var(--surface)] text-[var(--foreground)] font-semibold"
                    : "text-[var(--foreground)] font-medium hover:bg-[var(--fg-overlay-05)]"
                }`}
              >
                {link.label}
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-[var(--foreground-subtle)]">
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </Link>
            </li>
          ))}
        </ul>

        <p className="mt-7 mb-3 text-[10px] tracking-[0.18em] uppercase font-medium text-[var(--foreground-subtle)]">
          {t.categories}
        </p>
        <ul className="grid grid-cols-4 gap-2">
          {tiles.map((tile) => (
            <li key={tile.href}>
              <Link
                href={tile.href}
                onClick={onClose}
                className="h-16 px-1.5 rounded-2xl bg-[var(--surface)] flex items-center justify-center text-center text-[12.5px] leading-[1.25] font-medium text-[var(--foreground)] hover:bg-[var(--fg-overlay-08)] transition-colors"
              >
                <span className="line-clamp-2 break-words">{tile.label}</span>
              </Link>
            </li>
          ))}
        </ul>
        <Link
          href="/brands"
          onClick={onClose}
          className="mt-2 h-12 px-5 rounded-full bg-[var(--fg-overlay-08)] flex items-center justify-between text-[15px] font-medium text-[var(--foreground)]"
        >
          {t.allBrands}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </Link>

        {/* The feature pages (G2-27), named as in the footer's "What GOO can do". */}
        <p className="mt-7 mb-1 text-[10px] tracking-[0.18em] uppercase font-medium text-[var(--foreground-subtle)]">
          {t.canDo}
        </p>
        <ul className="flex flex-col">
          {[
            { href: "/ai-stylist", label: t.aiStylist },
            { href: "/look-builder", label: t.lookBuilder },
            { href: "/look-images", label: t.lookImages },
          ].map((f) => (
            <li key={f.href}>
              <Link
                href={f.href}
                onClick={onClose}
                className="h-12 -mx-1 px-4 rounded-2xl flex items-center justify-between text-[16px] font-medium text-[var(--foreground)] hover:bg-[var(--fg-overlay-05)] transition-colors"
              >
                {f.label}
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-[var(--foreground-subtle)]">
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </Link>
            </li>
          ))}
        </ul>

        {isLoaded && !isSignedIn && (
          <div className="mt-7 grid grid-cols-2 gap-2">
            <Link href="/login" onClick={onClose}
              className="h-12 px-5 rounded-full bg-[var(--fg-overlay-08)] flex items-center justify-center text-[15px] font-medium text-[var(--foreground)]">
              {t.signIn}
            </Link>
            <Link href="/register" onClick={onClose}
              className="h-12 px-6 rounded-full bg-[var(--foreground)] text-[var(--background)] flex items-center justify-center text-[15px] font-semibold">
              {t.signUp}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
