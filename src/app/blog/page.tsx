import type { Metadata } from "next";
import { getAllBlogPosts } from "@/lib/data/db";
import JournalFeed from "@/components/blog/JournalFeed";
import { pageMetadata } from "@/lib/seo";
import ByLocale from "@/components/i18n/ByLocale";

export const revalidate = 300;

export const metadata: Metadata = pageMetadata({
  title: "Journal: Style Essays & Shopping Guides",
  description:
    "Style essays, shopping guides, product updates and announcements from GOO. Filter by topic or year.",
  path: "/blog",
});

export default async function BlogPage() {
  const posts = await getAllBlogPosts({ publishedOnly: true });

  return (
    <div className="min-h-screen">
      <div className="max-w-[1440px] mx-auto px-4 md:px-12">
        {/* G2-28: one calm title at every width, the redesign's page header
            (as on /plans and /cart): 28px on a phone, big caps on a laptop. */}
        <header className="pt-5 mb-5 md:pt-20 md:mb-10">
          <h1 className="text-[28px] leading-[1.15] font-semibold tracking-[-0.02em] md:text-6xl md:leading-[1.05] md:font-black md:uppercase md:tracking-[-0.022em] text-[var(--foreground)]">
            <ByLocale en="Journal" uk="Журнал" />
          </h1>
          <p className="mt-2 max-w-xl text-[15px] leading-[1.45] text-[var(--foreground-muted)] md:mt-4 md:text-[17px]">
            <ByLocale
              en="Style guides and shopping notes: what to wear, and where to buy it."
              uk="Гіди зі стилю та нотатки про покупки: що носити і де це купити."
            />
          </p>
        </header>

        {posts.length === 0 ? (
          <p className="border-t border-[var(--border)] pt-8 text-[15px] text-[var(--foreground-muted)]">
            <ByLocale en="New posts coming soon." uk="Нові дописи скоро." />
          </p>
        ) : (
          // The feed and its filters are the only client-side part of the page;
          // the shell above stays static and cached.
          <JournalFeed posts={posts} />
        )}

        <div className="mb-16" />
      </div>
    </div>
  );
}
