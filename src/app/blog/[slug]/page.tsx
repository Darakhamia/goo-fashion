import Link from "next/link";
import { cache } from "react";
import { socialImageUrl } from "@/lib/image";
import Image from "@/components/ui/Image";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import { getAllBlogPosts, getBlogPostBySlug, getProductsByIds, isDeletedBlogSlug } from "@/lib/data/db";
import { linkCatalogMentions, linkedProductIds, renderBlogBody, splitBlogSections } from "@/lib/blog-render";
import { isProductAvailable } from "@/lib/availability";
import type { Product } from "@/lib/types";
import { allLandings } from "@/lib/server/landing";
import { BUILD_DATA_TIMEOUT_MS, withTimeout } from "@/lib/server/with-timeout";
import JsonLd from "@/components/seo/JsonLd";
import ReadingProgress from "@/components/blog/ReadingProgress";
import ShareRow from "@/components/blog/ShareRow";
import ShopTheSection, { type SectionProduct } from "@/components/blog/ShopTheSection";
import JournalCard, { BlogCategoryName, JournalDate, ReadTime } from "@/components/blog/JournalCard";
import ByLocale from "@/components/i18n/ByLocale";
import { displayProductName } from "@/lib/product-name";
import { cheapestOffer, storefrontRates } from "@/lib/server/fx";
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL, absoluteUrl, fittedTitle, blogPostingJsonLd, breadcrumbJsonLd, displayedPriceLabel } from "@/lib/seo";

export const revalidate = 300;

// G2-158: the published posts are rendered at build time, so the first visit
// after a deploy is served from the cache instead of waiting for the database
// (2.3 s on 13.12). A post published later is cached on its first visit; the
// blog API's revalidatePath refreshes a post when it is edited. A database that
// can't be read at build time prerenders none — each post is then cached on its
// first visit, as before.
export async function generateStaticParams(): Promise<{ slug: string }[]> {
  const posts = await withTimeout(getAllBlogPosts({ publishedOnly: true }), [], "journal build", BUILD_DATA_TIMEOUT_MS);
  return posts.map((p) => ({ slug: p.slug }));
}

// generateMetadata and the page both need the post; one request reads it once.
const loadPost = cache((slug: string) => getBlogPostBySlug(slug));

interface Props {
  params: Promise<{ slug: string }>;
}

/**
 * A linked product as "Shop this section" shows it, or null when it can't be
 * bought: sold out everywhere, no price, no photo. The price is the cheapest
 * store that still has it, as the product page prints it.
 */
async function toSectionProduct(p: Product, rates: Record<string, number>): Promise<SectionProduct | null> {
  if (!isProductAvailable(p)) return null;
  const imageUrl = p.imageUrl || p.images?.[0] || "";
  if (!imageUrl) return null;
  // The cheapest store that still has it, picked as the product page picks
  // (`cheapestOffer`: across currencies, a misread price left out) and printed
  // with the page's rates (G2-108).
  const live = (p.retailers ?? [])
    .filter((r) => r.availability !== "sold out")
    .map((r) => ({ price: Number(r.price), currency: r.currency ?? p.currency }));
  const best = await cheapestOffer(live, { amount: Number(p.priceMin), currency: p.currency ?? "USD" });
  if (!(best.amount > 0)) return null;
  return {
    id: p.id,
    brand: p.brand,
    name: displayProductName(p),
    priceLabel: displayedPriceLabel(best.amount, best.currency, rates),
    imageUrl,
    bgColor: p.bgColor,
  };
}

/**
 * The post body cut into sections at its `<h2>` headings, each with the
 * products it links to (G2-68). A product linked from two sections shows under
 * the first only. `byId` holds the linked products that can be bought; a
 * catalogue that can't be read costs the rails, not the post.
 */
function bodySections(html: string, byId: Map<string, SectionProduct>): { html: string; heading: string | null; products: SectionProduct[] }[] {
  const seen = new Set<string>();
  return splitBlogSections(html).map((section) => ({
    html: section,
    heading: sectionHeading(section),
    products: linkedProductIds(section, SITE_URL)
      .filter((id) => {
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      })
      .map((id) => byId.get(id))
      .filter((p): p is SectionProduct => Boolean(p)),
  }));
}

/**
 * A section's `<h2>` as plain text, for the name of its "Shop this section"
 * (G2-168). Null for the opening part before the first heading.
 */
function sectionHeading(section: string): string | null {
  const h2 = /<h2\b[^>]*>([\s\S]*?)<\/h2>/i.exec(section);
  const text = h2
    ? h2[1]
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/&quot;/g, '"')
        .replace(/&#0?39;|&apos;|&rsquo;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&")
        .replace(/\s+/g, " ")
        .trim()
    : "";
  return text || null;
}

/**
 * The products a post links to, as "Shop this section" shows them, by id. The
 * rates are the ones the product page prints with (G2-108), so "$250" here is
 * the "From $250" there; storefrontRates gives up on the provider after 3 s.
 */
async function sectionProducts(
  ids: string[],
  ratesP: Promise<{ rates: Record<string, number> }>,
): Promise<Map<string, SectionProduct>> {
  const [products, { rates }] = await Promise.all([
    ids.length ? withTimeout(getProductsByIds(ids), [], "journal section products") : Promise.resolve([]),
    ratesP,
  ]);
  const shown = await Promise.all(products.map((p) => toSectionProduct(p, rates)));
  return new Map(shown.filter((p): p is SectionProduct => Boolean(p)).map((p) => [p.id, p]));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await loadPost(slug);
  if (!post) {
    return { title: "Post not found" };
  }
  // The root layout's title template adds the site name.
  const title = post.metaTitle || post.title;
  const description = post.metaDescription || post.excerpt;
  // In a format the networks show (G2-130); none → the site card.
  const image = socialImageUrl(post.ogImage || post.coverImageUrl);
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

  // G2-158: what doesn't depend on the post starts with it, not after it.
  // Read one after another, the post, the catalogue pages, the products, the
  // rates and the other posts made a first visit wait 2.3 s; now it is the
  // post, then the products, with the rest alongside.
  // Catalogue pages that are indexed — brands, categories, a brand's kinds of
  // thing: the first mention of each in the post links there. A catalogue that
  // can't be read costs the links, not the post.
  const landingsP = withTimeout(allLandings(), [], "journal catalogue links");
  const ratesP = storefrontRates();
  const allP = getAllBlogPosts({ publishedOnly: true });

  const post = await loadPost(slug);
  if (!post) {
    // An article removed with the old Journal (G2-12): its address leads to
    // the Journal, not to an error.
    if (await isDeletedBlogSlug(slug)) permanentRedirect("/blog");
    notFound();
  }
  if (!post.isPublished) notFound();

  const body = post.body ? renderBlogBody(post.body) : "";
  const [landings, byId, all] = await Promise.all([
    landingsP,
    sectionProducts(body ? linkedProductIds(body, SITE_URL) : [], ratesP),
    allP,
  ]);
  const catalogLinks = landings.filter((l) => l.indexable).map((l) => ({ name: l.name, path: l.path }));
  const sections = body ? bodySections(linkCatalogMentions(body, catalogLinks), byId) : [];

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

      {/* G2-28, article variant А: one reading column. Sentence case
          throughout; the big caps title stays only on a laptop, as on the
          other redesigned pages. */}
      <div className="max-w-[820px] mx-auto px-4 md:px-12 pt-5 md:pt-16 pb-0 md:pb-8">
        {/* Desktop only: on a phone the header's back button leads to the Journal. */}
        <Link
          href="/blog"
          className="inline-flex items-center h-10 text-[13px] text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors max-md:hidden"
        >
          ← <ByLocale en="Journal" uk="Журнал" />
        </Link>

        {/* The category is a way back into the filtered feed, not just a label —
            it is how a reader who came in from search finds the rest of a run. */}
        <div className="flex flex-wrap items-center gap-2 mt-6 mb-5 max-md:mt-0 max-md:mb-3.5">
          {/* A soft chip (§12.10); on a phone `after:` stretches it to a 44px target. */}
          <Link
            href={`/blog?category=${encodeURIComponent(post.category)}`}
            className="relative inline-flex items-center h-8 px-3 rounded-full bg-[var(--fg-overlay-08)] text-[13px] text-[var(--foreground)] hover:opacity-75 transition-opacity duration-200 max-md:h-7 max-md:px-[11px] max-md:text-[12px] max-md:after:absolute max-md:after:inset-x-0 max-md:after:-inset-y-2"
          >
            <BlogCategoryName name={post.category} />
          </Link>
          <span className="text-[13px] text-[var(--foreground-muted)] max-md:text-[12px]"><ReadTime value={post.readTime} /></span>
        </div>

        <h1 className="text-4xl md:text-5xl font-black uppercase text-[var(--foreground)] leading-[1.05] tracking-tight mb-6 max-md:text-[28px] max-md:font-semibold max-md:normal-case max-md:leading-[1.15] max-md:tracking-[-0.02em] max-md:mb-3">
          {post.title}
        </h1>

        {post.excerpt && (
          <p className="text-xl text-[var(--foreground-muted)] leading-relaxed mb-8 max-md:text-[17px] max-md:leading-[1.5] max-md:mb-3.5">
            {post.excerpt}
          </p>
        )}

        {/* Byline — one quiet line, no rule and no box. */}
        <p className="flex flex-wrap items-center gap-x-1.5 text-[14px] text-[var(--foreground-muted)] max-md:text-[13px]">
          <span className="text-[var(--foreground)]">{post.authorName}</span>
          <span aria-hidden="true">·</span>
          <span><JournalDate iso={post.publishedAt} /></span>
        </p>
      </div>

      {/* Cover */}
      {post.coverImageUrl && (
        // G2-68: smaller than before — at most 880px wide and 2:1 (about
        // 440px tall on a laptop, 180px on a phone), David 06.12.
        <div className="max-w-[976px] mx-auto px-4 md:px-12 mb-14 max-md:mt-[18px] max-md:mb-0">
          <div className="relative aspect-[2/1] overflow-hidden rounded-2xl bg-[var(--surface)] max-md:rounded-[18px]">
            <Image
              src={post.coverImageUrl}
              alt={post.title}
              fill
              priority
              sizes="(max-width: 976px) 100vw, 880px"
              // G2-84: covers are mostly people; crop from the top so the
              // head stays in the 2:1 frame at every width.
              className="object-cover object-top"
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
                <ShopTheSection products={section.products} id={`shop-section-${i}`} heading={section.heading ?? post.title} />
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-[var(--foreground-muted)] italic max-md:text-[17px] max-md:leading-[1.6]">
            <ByLocale en="Full article coming soon." uk="Повний текст скоро." />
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
                className={`group rounded-2xl bg-[var(--surface)] p-6 md:p-8 max-md:rounded-[18px] max-md:p-4 ${
                  label === "Next" ? "md:text-right" : ""
                }`}
              >
                <p className="text-[13px] text-[var(--foreground-muted)] mb-2 max-md:mb-1 max-md:text-[12px]">
                  {label === "Next" ? (
                    <ByLocale en="Newer →" uk="Новіше →" />
                  ) : (
                    <ByLocale en="← Older" uk="← Раніше" />
                  )}
                </p>
                <p className="text-[17px] font-semibold text-[var(--foreground)] leading-snug group-hover:opacity-70 transition-opacity duration-200 max-md:text-[16px]">
                  {p.title}
                </p>
                <p className="mt-2 text-[13px] text-[var(--foreground-muted)] max-md:mt-0.5 max-md:text-[12px]">
                  <BlogCategoryName name={p.category} />
                </p>
              </Link>
            ) : (
              <span key={label} className="hidden md:block" />
            )
          )}
        </nav>
      )}

      {/* Keep reading — the Journal's own card, so the two pages agree (G2-28).
          Phone: a sideways rail; laptop: three in a row. */}
      {related.length > 0 && (
        <section className="max-w-[1440px] mx-auto px-4 md:px-12 pb-20 max-md:pt-6 max-md:pb-8">
          <h2 className="mb-5 text-[20px] font-semibold tracking-[-0.01em] text-[var(--foreground)] max-md:mb-3">
            <ByLocale en="Keep reading" uk="Читати далі" />
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-md:flex max-md:gap-3 max-md:overflow-x-auto max-md:no-scrollbar max-md:-mx-4 max-md:px-4">
            {related.map((p) => (
              <div key={p.slug} className="min-w-0 max-md:w-[260px] max-md:shrink-0">
                <JournalCard post={p} compact sizes="(max-width: 768px) 260px, 33vw" />
              </div>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
