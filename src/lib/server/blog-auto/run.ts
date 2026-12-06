/**
 * One run of the automatic Journal (G2-29): take the next topic from the plan,
 * have it written, and save it as a draft — an unpublished post a person reads
 * and publishes in goo-studio → Blog (Давид 06.12: the first two months every
 * article goes out only after a human check).
 *
 * Called by GET /api/blog/cron/draft on a Coolify Scheduled Task. Each run is
 * logged in `blog_auto_runs` with its cost. Missing that table is survivable:
 * the draft is still written, only the log and the monthly cap are lost.
 */
import OpenAI from "openai";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { blogPostToDb, createBlogPost, readAllBlogPosts, readAllProducts } from "@/lib/data/db";
import { estimateReadTime } from "@/lib/blog-render";
import { getOpenAIKey } from "@/lib/server/get-openai-key";
import { BLOG_TOPICS, type BlogTopic } from "./topics";
import { MIN_PRODUCTS, pickProducts, type ArticleProduct } from "./products";
import { BLOG_AUTO_MODEL, writeArticle, type WriteUsage } from "./write";

/** Drafts per calendar month (UTC). The schedule asks for 5; this stops a repeated call from making more. */
export const MONTHLY_DRAFTS = 5;
/** A topic that failed this many times is passed over: one bad topic must not stall the plan. */
const MAX_FAILURES_PER_TOPIC = 2;

export type RunStatus = "drafted" | "dry" | "failed" | "skipped";

export interface RunResult {
  status: RunStatus;
  topic?: string;
  postId?: string;
  slug?: string;
  title?: string;
  costUsd?: number;
  detail: string;
  /** Dry run only: the article that would have been saved. */
  preview?: { title: string; metaTitle: string; metaDescription: string; excerpt: string; body: string };
}

interface RunRow {
  topic_slug: string | null;
  status: string;
  created_at: string;
}

async function readRuns(): Promise<RunRow[] | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("blog_auto_runs")
    .select("topic_slug, status, created_at")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) {
    console.error("[blog-auto] cannot read blog_auto_runs:", error.message);
    return null;
  }
  return (data ?? []) as RunRow[];
}

async function logRun(row: {
  topic_slug?: string;
  post_id?: string;
  status: RunStatus;
  usage?: WriteUsage;
  detail: string;
}): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from("blog_auto_runs").insert({
    topic_slug: row.topic_slug ?? null,
    post_id: row.post_id ?? null,
    status: row.status,
    model: row.usage ? BLOG_AUTO_MODEL : null,
    input_tokens: row.usage?.inputTokens ?? 0,
    output_tokens: row.usage?.outputTokens ?? 0,
    cost_usd: row.usage?.costUsd ?? 0,
    detail: row.detail.slice(0, 2000),
  });
  if (error) console.error("[blog-auto] cannot log the run:", error.message);
}

function startOfMonthUtc(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

/** The next topic: in plan order, no post with its slug yet, not failed too often, enough products. */
export function nextTopic(
  topics: readonly BlogTopic[],
  takenSlugs: Set<string>,
  failures: Map<string, number>,
  productsFor: (t: BlogTopic) => ArticleProduct[],
): { topic: BlogTopic; products: ArticleProduct[] } | { topic: null; passed: string[] } {
  const passed: string[] = [];
  for (const topic of topics) {
    if (takenSlugs.has(topic.slug)) continue;
    if ((failures.get(topic.slug) ?? 0) >= MAX_FAILURES_PER_TOPIC) {
      passed.push(`${topic.slug}: failed ${MAX_FAILURES_PER_TOPIC} times`);
      continue;
    }
    const products = productsFor(topic);
    if (products.length < MIN_PRODUCTS) {
      passed.push(`${topic.slug}: ${products.length} live products, ${MIN_PRODUCTS} needed`);
      continue;
    }
    return { topic, products };
  }
  return { topic: null, passed };
}

export async function runBlogAuto(opts: { dry?: boolean } = {}): Promise<RunResult> {
  const dry = !!opts.dry;
  if (!isSupabaseConfigured) return { status: "skipped", detail: "Database not configured." };

  const runs = await readRuns();
  if (!dry && runs) {
    const since = startOfMonthUtc();
    const thisMonth = runs.filter((r) => r.status === "drafted" && r.created_at >= since).length;
    if (thisMonth >= MONTHLY_DRAFTS) {
      const detail = `Already ${thisMonth} drafts this month, the limit is ${MONTHLY_DRAFTS}.`;
      return { status: "skipped", detail };
    }
  }

  const apiKey = await getOpenAIKey();
  if (!apiKey) {
    const detail = "OpenAI API key not configured (OPENAI_API_KEY or Settings).";
    await logRun({ status: "failed", detail });
    return { status: "failed", detail };
  }

  const [{ posts, error: postsError }, { products: catalogue, error: catalogueError }] = await Promise.all([
    readAllBlogPosts(),
    readAllProducts(),
  ]);
  if (postsError || catalogueError) {
    // Without the post list a topic could be written twice; without the
    // catalogue there is nothing to link. Neither is worth guessing past.
    const detail = `Could not read ${postsError ? `posts: ${postsError}` : `catalogue: ${catalogueError}`}`;
    await logRun({ status: "failed", detail });
    return { status: "failed", detail };
  }

  const failures = new Map<string, number>();
  for (const r of runs ?? []) {
    if (r.status === "failed" && r.topic_slug) failures.set(r.topic_slug, (failures.get(r.topic_slug) ?? 0) + 1);
  }
  const pick = nextTopic(
    BLOG_TOPICS,
    new Set(posts.map((p) => p.slug)),
    failures,
    (t) => pickProducts(t, catalogue),
  );
  if (!pick.topic) {
    const detail = `No topic left to write. Add lines to src/lib/server/blog-auto/topics.ts.${
      pick.passed.length ? ` Passed over: ${pick.passed.join("; ")}` : ""
    }`;
    await logRun({ status: "skipped", detail });
    return { status: "skipped", detail };
  }
  const { topic, products } = pick;

  const client = new OpenAI({ apiKey, timeout: 90_000 });
  let written;
  try {
    written = await writeArticle(client, topic, products);
  } catch (e) {
    const detail = `OpenAI call failed: ${e instanceof Error ? e.message : String(e)}`;
    await logRun({ topic_slug: topic.slug, status: "failed", detail });
    return { status: "failed", topic: topic.slug, detail };
  }

  if (!written.ok) {
    const detail = `The article did not pass the checks twice: ${written.problems.join("; ")}`;
    await logRun({ topic_slug: topic.slug, status: "failed", usage: written.usage, detail });
    return { status: "failed", topic: topic.slug, costUsd: written.usage.costUsd, detail };
  }

  const { draft, linkedIds } = written.check;
  const cover = linkedIds.map((id) => products.find((p) => p.id === id)?.imageUrl).find(Boolean) ?? "";

  if (dry) {
    const detail = `Dry run, nothing saved. ${linkedIds.length} product links, ${written.usage.attempts} attempt(s).`;
    await logRun({ topic_slug: topic.slug, status: "dry", usage: written.usage, detail });
    return {
      status: "dry",
      topic: topic.slug,
      slug: topic.slug,
      title: draft.title,
      costUsd: written.usage.costUsd,
      detail,
      preview: draft,
    };
  }

  const row = blogPostToDb({
    slug: topic.slug,
    title: draft.title,
    excerpt: draft.excerpt,
    body: draft.body,
    category: topic.category,
    // A catalogue photo of a piece the article links: ours to use, unlike a
    // source publication's picture (see the generate-post route).
    coverImageUrl: cover,
    readTime: estimateReadTime(draft.body),
    authorName: "GOO",
    metaTitle: draft.metaTitle,
    metaDescription: draft.metaDescription,
    isPublished: false,
  });
  const { post, error } = await createBlogPost(row);
  if (!post) {
    const detail = `Could not save the draft: ${error ?? "unknown error"}`;
    await logRun({ topic_slug: topic.slug, status: "failed", usage: written.usage, detail });
    return { status: "failed", topic: topic.slug, costUsd: written.usage.costUsd, detail };
  }

  const detail = `Draft saved: "${post.title}", ${linkedIds.length} product links, ${written.usage.attempts} attempt(s), $${written.usage.costUsd.toFixed(4)}.`;
  await logRun({ topic_slug: topic.slug, post_id: post.id, status: "drafted", usage: written.usage, detail });
  return {
    status: "drafted",
    topic: topic.slug,
    postId: post.id,
    slug: post.slug,
    title: post.title,
    costUsd: written.usage.costUsd,
    detail,
  };
}
