import Link from "next/link";
import Image from "@/components/ui/Image";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import { getAllBlogPosts, getBlogPostBySlug, getProductsByIds, isDeletedBlogSlug } from "@/lib/data/db";
import { linkCatalogMentions, linkedProductIds, renderBlogBody, splitBlogSections } from "@/lib/blog-render";
import { isProductAvailable } from "@/lib/availability";
import type { Product } from "@/lib/types";
import { allLandings } from "@/lib/server/landing";
import { withTimeout } from "@/lib/server/with-timeout";
import JsonLd from "@/components/seo/JsonLd";
import ReadingProgress from "@/components/blog/ReadingProgress";
import ShareRow from "@/components/blog/ShareRow";
import ShopTheSection, { type SectionProduct } from "@/components/blog/ShopTheSection";
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL, absoluteUrl, fittedTitle, blogPostingJsonLd, breadcrumbJsonLd, displayedPriceLabel } from "@/lib/seo";

export const revalidate = 300;

// `revalidate` alone cached nothing: a dynamic segment with no
// generateStaticParams renders on every request. An empty list prerenders no
// post at build time and caches each on its first visit; the blog API's
// revalidatePath refreshes a post when it is edited.
export async function generateStaticParams(): Promise<{ slug: string }[]> {
  return [];
}

interface Props {
  params: Promise<{ slug: string }>;
}

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return "";
  }
}

/**
 * A linked product as "Shop this section" shows it, or null when it can't be
 * bought: sold out everywhere, no price, no photo. The price is the cheapest
 * store that still has it, as the product page prints it.
 */
function toSectionProduct(p: Product): SectionProduct | null {
  if (!isProductAvailable(p)) return null;
  const imageUrl = p.imageUrl || p.images?.[0] || "";
  if (!imageUrl) return null;
  const live = (p.retailers ?? []).filter((r) => r.availability !== "sold out" && Number(r.price) > 0);
  const best = live.length ? live.reduce((a, b) => (Number(b.price) < Number(a.price) ? b : a)) : null;
  const amount = best ? Number(best.price) : Number(p.priceMin);
  if (!(amount > 0)) return null;
  return {
    id: p.id,
    brand: p.brand,
    name: p.name,
    priceLabel: displayedPriceLabel(amount, best?.currency ?? p.currency),
    imageUrl,
    bgColor: p.bgColor,
  };
}

/**
 * The post body cut into sections at its `<h2>` headings, each with the
 * products it links to (G2-68). A product linked from two sections shows under
 * the first only. A catalogue that can't be read costs the rails, not the post.
 */
async function bodySections(html: string): Promise<{ html: string; products: SectionProduct[] }[]> {
  const sections = splitBlogSections(html);
  const seen = new Set<string>();
  const idsBySection = sections.map((section) =>
    linkedProductIds(section, SITE_URL).filter((id) => {
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    }),
  );
  const products = seen.size
    ? await withTimeout(getProductsByIds([...seen]), [], "journal section products")
    : [];
  const byId = new Map<string, SectionProduct>();
  for (const p of products) {
    const shown = toSectionProduct(p);
    if (shown) byId.set(p.id, shown);
  }
  return sections.map((section, i) => ({
    html: section,
    products: idsBySection[i].map((id) => byId.get(id)).filter((p): p is SectionProduct => Boolean(p)),
  }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await getBlogPostBySlug(slug);
  if (!post) {
    return { title: "Post not found" };
  }
  // The root layout's title template adds the site name.
  const title = post.metaTitle || post.title;
  const description = post.metaDescription || post.excerpt;
  const image = post.ogImage || post.coverImageUrl;
  return {
    title: fittedTitle(title),
    description,
    openGraph: {
      title,
      description,
      siteName: SITE_NAME,
      url: `/blog/${post.slug}`,
      type: "article",
      images: image ? [{ url: image }] : [DEFAULT_OG_IMAGE],
      publishedTime: post.publishedAt,
      authors: [post.authorName],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: image ? [image] : undefined,
    },
    alternates: {
      canonical: `/blog/${post.slug}`,
    },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = await getBlogPostBySlug(slug);
  if (!post) {
    // An article removed with the old Journal (G2-12): its address leads to
    // the Journal, not to an error.
    if (await isDeletedBlogSlug(slug)) permanentRedirect("/blog");
    notFound();
  }
  if (!post.isPublished) notFound();

  // Catalogue pages that are indexed — brands, categories, a brand's kinds of
  // thing: the first mention of each in the post links there. A
  // catalogue that can't be read costs the links, not the post.
  const catalogLinks = (await withTimeout(allLandings(), [], "journal catalogue links"))
    .filter((l) => l.indexable)
    .map((l) => ({ name: l.name, path: l.path }));

  const sections = post.body
    ? await bodySections(linkCatalogMentions(renderBlogBody(post.body), catalogLinks))
    : [];

  const all = await getAllBlogPosts({ publishedOnly: true });

  // getAllBlogPosts returns newest first, so the neighbours in that array are
  // the neighbours in time: previous = published before, next = after.
  const index = all.findIndex((p) => p.slug === post.slug);
  const newer = index > 0 ? all[index - 1] : null;
  const older = index >= 0 && index < all.length - 1 ? all[index + 1] : null;

  // Prefer posts from the same category, then fill up from the rest, so a
  // thinly-populated category still gets three cards under it.
  const others = all.filter((p) => p.slug !== post.slug);
  const related = [
    ...others.filter((p) => p.category === post.category),
    ...others.filter((p) => p.category !== post.category),
  ].slice(0, 3);

  const jsonLd = blogPostingJsonLd({
    title: post.title,
    excerpt: post.excerpt,
    coverImageUrl: post.coverImageUrl,
    publishedAt: post.publishedAt,
    updatedAt: post.updatedAt,
    authorName: post.authorName,
    category: post.category,
    slug: post.slug,
  });
  const breadcrumb = breadcrumbJsonLd([
    { name: "Home", url: SITE_URL },
    { name: "Journal", url: absoluteUrl("/blog") },
    { name: post.title },
  ]);

  return (
    <article className="min-h-screen">
      <JsonLd data={[jsonLd, breadcrumb]} />
      <ReadingProgress />

      <div className="max-w-[820px] mx-auto px-4 md:px-12 pt-5 md:pt-20 pb-0 md:pb-8">
        {/* Desktop only: on a phone the header's back button leads to the Journal. */}
        <Link
          href="/blog"
          className="text-[10px] tracking-[0.18em] uppercase text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors max-md:hidden"
        >
          ← Journal
        </Link>

        {/* The category is a way back into the filtered feed, not just a label —
            it is how a reader who came in from search finds the rest of a run. */}
        <div className="flex flex-wrap items-center gap-3 mt-10 mb-6 max-md:mt-0 max-md:mb-3.5 max-md:gap-2">
          {/* Phones: a soft chip — 28px, with `after:` stretching it to a 44px target. */}
          <Link
            href={`/blog?category=${encodeURIComponent(post.category)}`}
            className="relative text-[10px] tracking-[0.16em] uppercase border border-[var(--border)] text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:border-[var(--border-strong)] px-3 py-1.5 rounded-full transition-colors duration-200 max-md:h-7 max-md:flex max-md:items-center max-md:px-[11px] max-md:py-0 max-md:border-0 max-md:bg-[var(--fg-overlay-08)] max-md:text-[12px] max-md:tracking-normal max-md:normal-case max-md:text-[var(--foreground)] max-md:after:absolute max-md:after:inset-x-0 max-md:after:-inset-y-2"
          >
            {post.category}
          </Link>
          <span className="text-[10px] text-[var(--foreground-subtle)] max-md:text-[12px] max-md:text-[var(--foreground-muted)]">{post.readTime} read</span>
        </div>

        <h1 className="text-4xl md:text-5xl font-black uppercase text-[var(--foreground)] leading-[1.05] tracking-tight mb-6 max-md:text-[28px] max-md:font-semibold max-md:normal-case max-md:leading-[1.15] max-md:tracking-[-0.02em] max-md:mb-3">
          {post.title}
        </h1>

        {post.excerpt && (
          <p className="text-lg md:text-xl text-[var(--foreground-muted)] leading-relaxed mb-8 max-md:text-[17px] max-md:leading-[1.5] max-md:mb-3.5">
            {post.excerpt}
          </p>
        )}

        {/* Byline — a hairline rule instead of a boxed card, per the site's
            "depth is a 1px border" rule. */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--border)] pt-5 max-md:border-0 max-md:pt-0 max-md:gap-x-1">
          <span className="text-[11px] font-medium text-[var(--foreground)] max-md:text-[13px] max-md:font-normal max-md:text-[var(--foreground-muted)]">{post.authorName}</span>
          <span className="w-px h-3 bg-[var(--border-strong)] max-md:hidden" />
          <span aria-hidden="true" className="md:hidden text-[13px] text-[var(--foreground-muted)]">·</span>
          <span className="text-[11px] text-[var(--foreground-subtle)] max-md:text-[13px] max-md:text-[var(--foreground-muted)]">
            {formatDate(post.publishedAt)}
          </span>
        </div>
      </div>

      {/* Cover */}
      {post.coverImageUrl && (
        // G2-68: smaller than before — at most 880px wide and 2:1 (about
        // 440px tall on a laptop, 180px on a phone), David 06.12.
        <div className="max-w-[976px] mx-auto px-4 md:px-12 mb-14 max-md:mt-[18px] max-md:mb-0">
          <div className="relative aspect-[2/1] overflow-hidden rounded-2xl border border-[var(--border)] max-md:rounded-[18px] max-md:border-0">
            <Image
              src={post.coverImageUrl}
              alt={post.title}
              fill
              priority
              sizes="(max-width: 976px) 100vw, 880px"
              className="object-cover"
            />
          </div>
        </div>
      )}

      {/* Body */}
      <div className="max-w-[720px] mx-auto px-4 md:px-12 pb-16 max-md:pt-[22px] max-md:pb-7">
        {sections.length ? (
          // One prose block per section, its products under it (G2-68).
          <div>
            {sections.map((section, i) => (
              <div key={i}>
                <div
                  className="blog-prose text-[var(--foreground)]"
                  dangerouslySetInnerHTML={{ __html: section.html }}
                />
                <ShopTheSection products={section.products} />
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-[var(--foreground-muted)] italic max-md:text-[17px] max-md:leading-[1.6]">
            Full article coming soon.
          </p>
        )}

        <div className="mt-16 pt-8 border-t border-[var(--border)] max-md:mt-7 max-md:pt-0 max-md:border-0">
          <ShareRow title={post.title} />
        </div>
      </div>

      {/* Previous / next in time */}
      {(newer || older) && (
        <nav
          aria-label="More posts"
          className="max-w-[1440px] mx-auto px-3 md:px-12 pb-16 grid grid-cols-1 md:grid-cols-2 gap-4 max-md:pb-2 max-md:gap-2.5"
        >
          {[
            { post: older, label: "Previous" },
            { post: newer, label: "Next" },
          ].map(({ post: p, label }) =>
            p ? (
              <Link
                key={label}
                href={`/blog/${p.slug}`}
                className={`group rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 md:p-8 hover:border-[var(--border-strong)] transition-colors duration-200 max-md:rounded-[18px] max-md:border-0 max-md:p-4 ${
                  label === "Next" ? "md:text-right" : ""
                }`}
              >
                <p className="text-[10px] tracking-[0.18em] uppercase font-medium text-[var(--foreground-subtle)] mb-3 max-md:mb-1.5 max-md:text-[12px] max-md:tracking-normal max-md:normal-case max-md:font-normal max-md:text-[var(--foreground-muted)]">
                  {label === "Next" ? "Newer →" : "← Older"}
                </p>
                <p className="text-[15px] font-semibold text-[var(--foreground)] leading-snug group-hover:opacity-70 transition-opacity duration-200 max-md:text-[16px]">
                  {p.title}
                </p>
                <p className="mt-2 text-[10px] tracking-[0.16em] uppercase text-[var(--foreground-subtle)] max-md:mt-0.5 max-md:text-[12px] max-md:tracking-normal max-md:normal-case max-md:text-[var(--foreground-muted)]">
                  {p.category}
                </p>
              </Link>
            ) : (
              <span key={label} className="hidden md:block" />
            )
          )}
        </nav>
      )}

      {/* Related — same card recipe as the feed, so the two pages agree */}
      {related.length > 0 && (
        <section className="max-w-[1440px] mx-auto px-4 md:px-12 pb-20 max-md:pt-6 max-md:pb-8">
          {/* Phones: a 20px section heading and a sideways rail of cards (mockup v2 «Б · Статья»). */}
          <p className="text-[10px] tracking-[0.18em] uppercase font-medium text-[var(--foreground-subtle)] mb-6 max-md:text-[20px] max-md:font-semibold max-md:tracking-[-0.01em] max-md:normal-case max-md:text-[var(--foreground)] max-md:mb-3">
            Keep reading
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-md:flex max-md:gap-2.5 max-md:overflow-x-auto max-md:no-scrollbar max-md:-mx-4 max-md:px-4">
            {related.map((p) => (
              <Link
                key={p.slug}
                href={`/blog/${p.slug}`}
                className="group flex flex-col rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden hover:border-[var(--border-strong)] transition-colors duration-200 max-md:w-[250px] max-md:shrink-0 max-md:rounded-2xl max-md:border-0"
              >
                <div className="img-zoom relative aspect-[3/2] overflow-hidden">
                  <Image
                    src={p.coverImageUrl}
                    alt={p.title}
                    fill
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className="object-cover"
                  />
                </div>
                <div className="p-6 max-md:px-3.5 max-md:pt-3 max-md:pb-3.5">
                  <div className="flex items-center gap-3 mb-3 max-md:gap-1 max-md:mb-0.5">
                    <span className="text-[10px] tracking-[0.16em] uppercase text-[var(--foreground-subtle)] max-md:text-[12px] max-md:tracking-normal max-md:normal-case max-md:text-[var(--foreground-muted)]">
                      {p.category}
                    </span>
                    <span className="w-px h-3 bg-[var(--border-strong)] max-md:hidden" />
                    <span aria-hidden="true" className="md:hidden text-[12px] text-[var(--foreground-muted)]">·</span>
                    <span className="text-[10px] text-[var(--foreground-subtle)] max-md:text-[12px] max-md:text-[var(--foreground-muted)]">
                      {p.readTime} read
                    </span>
                  </div>
                  <h3 className="text-[15px] font-semibold text-[var(--foreground)] leading-snug group-hover:opacity-70 transition-opacity duration-200">
                    {p.title}
                  </h3>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
