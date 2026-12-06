/**
 * The automatic Journal (G2-29), run with a stand-in model.
 *
 *   npx tsx scripts/blog-auto-check.ts
 *
 * No key and no database: a small catalogue is made up here. The "model"
 * first answers the way real models go wrong — a meta title too long, a link to
 * a product that is not in the list, a made-up price and a discount — then
 * answers correctly when told what failed. The script exits non-zero when a
 * check that should hold does not. Run it after changing src/lib/server/blog-auto.
 */
import type { Product } from "../src/lib/types";
import { BLOG_TOPICS, type BlogTopic } from "../src/lib/server/blog-auto/topics";
import { pickProducts } from "../src/lib/server/blog-auto/products";
import { checkDraft } from "../src/lib/server/blog-auto/validate";
import { nextTopic } from "../src/lib/server/blog-auto/run";
import { writeArticle, type ChatClient } from "../src/lib/server/blog-auto/write";

let failed = 0;
function expect(ok: boolean, what: string) {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failed++;
}

let n = 0;
type PieceInput = Omit<Partial<Product>, "brand"> & Pick<Product, "name" | "category"> & { brand: string };
function piece(p: PieceInput, price = 120, extra: Partial<Product["retailers"][number]> = {}): Product {
  n++;
  return {
    id: `p${n}`,
    description: "",
    imageUrl: `https://img.example/p${n}.jpg`,
    images: [],
    colors: [],
    sizes: [],
    material: "",
    priceMin: price,
    priceMax: price,
    currency: "USD",
    isNew: false,
    isSaved: false,
    styleKeywords: [],
    createdAt: `2026-11-${String(10 + n).padStart(2, "0")}`,
    retailers: [
      { name: "Store", url: `https://store.example/p${n}`, price, currency: "USD", availability: "in stock", isOfficial: true, ...extra },
    ],
    ...p,
  } as Product;
}

const catalogue: Product[] = [
  piece({ name: "Club Zip Hoodie Pink", brand: "Scuffers", category: "tops" }, 150),
  piece({ name: "Logo Zip Hoodie Grey", brand: "Scuffers", category: "tops" }, 140),
  piece({ name: "Wide Leg Jeans", brand: "Scuffers", category: "jeans" }, 180),
  piece({ name: "Sold Out Cap", brand: "Scuffers", category: "accessories" }, 60, { availability: "sold out" }),
  piece({ name: "No Link Tee", brand: "Scuffers", category: "tops" }, 50, { url: "" }),
  piece({ name: "Stature Hoodie", brand: "Hoodrich", category: "tops" }, 90),
];

// ── Products ────────────────────────────────────────────────────────────────
const scuffers = BLOG_TOPICS.find((t) => t.brand === "Scuffers")!;
const picked = pickProducts(scuffers, catalogue);
expect(picked.length === 3, `Scuffers topic gets the 3 buyable Scuffers pieces (got ${picked.length})`);
expect(!picked.some((p) => p.name.includes("Sold Out") || p.name.includes("No Link")), "sold-out and link-less pieces are left out");
expect(picked.every((p) => p.path === `/product/${p.id}` && p.priceLabel.startsWith("$")), "path and price label are set");
expect(picked[0].category !== picked[1].category, "categories alternate (tops, jeans, tops)");

const hoodrich = BLOG_TOPICS.find((t) => t.slug === "hoodrich-what-to-buy-and-how-to-wear-it")!;
expect(pickProducts(hoodrich, catalogue).length === 1, "Hoodrich topic finds its one piece");

// ── Next topic ──────────────────────────────────────────────────────────────
const topics: BlogTopic[] = [hoodrich, scuffers];
const next = nextTopic(topics, new Set(), new Map(), (t) => pickProducts(t, catalogue));
expect(next.topic?.slug === scuffers.slug, "a topic with too few products is passed over");
const none = nextTopic(topics, new Set([scuffers.slug]), new Map(), (t) => pickProducts(t, catalogue));
expect(none.topic === null, "a topic with a post is done");
const failedTwice = nextTopic([scuffers], new Set(), new Map([[scuffers.slug, 2]]), (t) => pickProducts(t, catalogue));
expect(failedTwice.topic === null, "a topic that failed twice is passed over");
expect(new Set(BLOG_TOPICS.map((t) => t.slug)).size === BLOG_TOPICS.length, "plan slugs are unique");

// ── Draft check ─────────────────────────────────────────────────────────────
const para = (k: number) => `<p>${"Layer it under a coat and keep the rest plain. ".repeat(k)}</p>`;
const [a, b, c] = picked;
const goodBody =
  `<h2>Start with the hoodie</h2>${para(30)}<p>The <a href="${a.path}">pink club zip</a> costs ${a.priceLabel}.</p>` +
  `<h2>Add denim</h2>${para(30)}<p>Pair it with <a href="https://goo.example${c.path}">wide jeans</a>.</p>` +
  `<h2>Swap the colour</h2>${para(30)}<p>Or go <a href="${b.path}">grey</a>.</p>`;
const good = {
  title: "How to style a Scuffers zip hoodie this winter",
  metaTitle: "Scuffers zip hoodie: how to style it",
  metaDescription: "Three ways to wear a Scuffers zip hoodie with denim and layers.",
  excerpt: "Three ways to wear it.",
  body: goodBody,
};
const ok = checkDraft(good, scuffers, picked);
expect(ok.problems.length === 0, `a correct article passes (${ok.problems.join("; ") || "no problems"})`);
expect(ok.linkedIds.length === 3 && ok.draft.body.includes(`href="${c.path}"`), "an absolute link to our product is rewritten to its path");

const bad = {
  ...good,
  metaTitle: "Scuffers zip hoodie: the complete guide to styling it all winter long",
  body: `${goodBody.replace(a.priceLabel, "$99")}<p>Also <a href="/product/zzz">this</a> at 20% off.</p><img src="x">`,
};
const badCheck = checkDraft(bad, scuffers, picked);
const has = (s: string) => badCheck.problems.some((p) => p.includes(s));
expect(has("metaTitle is"), "a long meta title is caught");
expect(has("prices not in the product list: 99"), "a made-up price is caught");
expect(has("sales talk"), "a discount is caught");
expect(!badCheck.draft.body.includes("/product/zzz") && !badCheck.draft.body.includes("<img"), "a foreign link is unwrapped and <img> removed");

// ── Writer with a retry ─────────────────────────────────────────────────────
const answers = [bad, good];
const calls: number[] = [];
const fake = {
  chat: {
    completions: {
      create: async (req: { messages: unknown[] }) => {
        calls.push(req.messages.length);
        const answer = answers[calls.length - 1];
        return {
          choices: [{ finish_reason: "stop", message: { content: JSON.stringify(answer) } }],
          usage: { prompt_tokens: 3000, completion_tokens: 2000 },
        };
      },
    },
  },
} as unknown as ChatClient;

(async () => {
  const res = await writeArticle(fake, scuffers, picked);
  expect(res.ok, "the writer succeeds on the second try");
  expect(calls.length === 2 && calls[1] === calls[0] + 2, "the retry carries the first answer and the problems");
  expect(Math.abs(res.usage.costUsd - 0.0088) < 1e-9, `cost adds both calls: $${res.usage.costUsd}`);

  answers.splice(0, 2, bad, bad);
  calls.length = 0;
  const res2 = await writeArticle(fake, scuffers, picked);
  expect(!res2.ok && calls.length === 2, "two bad answers give up after two calls");

  console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
  process.exit(failed ? 1 : 0);
})();
