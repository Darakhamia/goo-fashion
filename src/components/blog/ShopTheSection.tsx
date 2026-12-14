import Link from "next/link";
import ProductImage from "@/components/product/ProductImage";
import { photoBackdrop } from "@/lib/image";
import ByLocale from "@/components/i18n/ByLocale";
import { pluralUk } from "@/lib/i18n/locale";

/** One product as the rail shows it: everything is read from the catalogue, not the article text. */
export interface SectionProduct {
  id: string;
  brand: string;
  name: string;
  /** As the product page prints it: "$250". */
  priceLabel: string;
  imageUrl: string;
  bgColor?: string;
}

/**
 * "Shop this section" — the products a journal section links to, at its end
 * (G2-68, variant В of the mockup). A row of three in the 720px text column
 * on a laptop, a sideways rail on a phone. Each tile opens the product page.
 *
 * Not `ProductCard`: the mockup David approved is a light tile without the
 * card's surface, like and bag buttons — a reading aid inside an article, not
 * a shop grid.
 */
export default function ShopTheSection({
  products,
  id,
  heading,
}: {
  products: SectionProduct[];
  /** Unique on the page: the region's name is read from `${id}-title` and `${id}-heading`. */
  id: string;
  /** The section's own heading as plain text, so each region has its own name (G2-168). */
  heading: string;
}) {
  if (!products.length) return null;
  // Named by the visible title in the reader's language and, after it, the
  // section's heading kept in a hidden span: an article has a rail per
  // section, and four landmarks all called "Shop this section" can't be told
  // apart in a screen reader's list (axe landmark-unique, G2-168).
  return (
    <aside
      aria-labelledby={`${id}-title ${id}-heading`}
      className="mt-8 mb-2 border-y border-[var(--border)] py-5 max-md:mt-6 max-md:py-4"
    >
      <span id={`${id}-heading`} hidden>{heading}</span>
      <div className="flex items-baseline justify-between mb-3">
        <p id={`${id}-title`} className="text-[15px] font-semibold text-[var(--foreground)] max-md:text-[17px]"><ByLocale en="Shop this section" uk="Купити з цього розділу" /></p>
        <span className="text-[11px] text-[var(--foreground-muted)] max-md:text-[12px]">
          <ByLocale
            en={`${products.length} ${products.length === 1 ? "piece" : "pieces"}`}
            uk={`${products.length} ${pluralUk(products.length, "річ", "речі", "речей")}`}
          />
        </span>
      </div>
      <ul className="grid grid-cols-3 gap-3 max-md:flex max-md:gap-2.5 max-md:overflow-x-auto max-md:no-scrollbar max-md:-mx-4 max-md:px-4">
        {products.map((p) => (
          <li key={p.id} className="min-w-0 max-md:w-[150px] max-md:shrink-0">
            <Link href={`/product/${p.id}`} className="group flex flex-col">
              <div
                className="relative aspect-[3/4] overflow-hidden rounded-xl bg-white mb-2"
                style={photoBackdrop(p.bgColor)}
              >
                <ProductImage
                  src={p.imageUrl}
                  alt={`${p.brand} ${p.name}`}
                  fill
                  sizes="(max-width: 768px) 150px, 210px"
                  className="object-contain transition-opacity duration-200 group-hover:opacity-80"
                />
              </div>
              <span className="text-[13px] text-[var(--foreground-muted)] truncate leading-snug">{p.brand}</span>
              <span className="text-[14px] font-semibold text-[var(--foreground)] truncate leading-snug mt-0.5">{p.name}</span>
              <span className="text-[14px] text-[var(--foreground)] mt-1">{p.priceLabel}</span>
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}
