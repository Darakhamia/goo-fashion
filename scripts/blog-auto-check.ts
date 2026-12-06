/**
 * The automatic Journal (G2-29), run with a stand-in model.
 *
 *   npx tsx scripts/blog-auto-check.ts
 *
 * No key and no database: a small catalogue is made up here. The "model"
 * first answers the way real models go wrong — a meta title too long, a link to
 * a product that is not in the list, a made-up price and a discount, too many
 * links, too few words (prod 06.12: 368 words, 7 links) — then answers
 * correctly when told what failed. The script exits non-zero when a
 * check that should hold does not. Run it after changing src/lib/server/blog-auto.
 */
import type { Product } from "../src/lib/types";
import { BLOG_TOPICS, type BlogTopic } from "../src/lib/server/blog-auto/topics";
import { pickProducts } from "../src/lib/server/blog-auto/products";
import { checkDraft, countWords, MIN_WORDS } from "../src/lib/server/blog-auto/validate";
import { countFailures, nextTopic, PRE_FIX_FAILURE } from "../src/lib/server/blog-auto/run";
import { MAX_CALLS, writeArticle, type ChatClient } from "../src/lib/server/blog-auto/write";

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
  ...[1, 2, 3, 4, 5].map((k) => piece({ name: `Scuffers Tee ${k}`, brand: "Scuffers", category: "tops" }, 40 + k)),
];

// ── Products ────────────────────────────────────────────────────────────────
const scuffers = BLOG_TOPICS.find((t) => t.brand === "Scuffers")!;
const allScuffers = pickProducts(scuffers, catalogue);
expect(allScuffers.length === 8, `Scuffers topic gets the 8 buyable Scuffers pieces (got ${allScuffers.length})`);
// The article checks below work with the first three pieces the topic gets.
const picked = pickProducts(scuffers, catalogue.filter((p) => !p.name.startsWith("Scuffers Tee")));
expect(picked.length === 3, `without the tees, the 3 buyable pieces (got ${picked.length})`);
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
const prodRuns = [
  { topic_slug: scuffers.slug, status: "failed", detail: `${PRE_FIX_FAILURE} body has 368 words`, created_at: "2026-12-06T19:00:00Z" },
  { topic_slug: scuffers.slug, status: "failed", detail: `${PRE_FIX_FAILURE} body links 7 products`, created_at: "2026-12-06T19:05:00Z" },
  { topic_slug: scuffers.slug, status: "failed", detail: "OpenAI call failed: timeout", created_at: "2026-12-08T10:17:00Z" },
  { topic_slug: hoodrich.slug, status: "drafted", detail: "Draft saved", created_at: "2026-12-08T10:17:00Z" },
];
const counted = countFailures(prodRuns);
expect(counted.get(scuffers.slug) === 1 && !counted.has(hoodrich.slug), "the two failures before the fix do not count, later ones do");
expect(
  nextTopic([scuffers], new Set(), counted, (t) => pickProducts(t, catalogue)).topic?.slug === scuffers.slug,
  "so the Scuffers topic stays in the queue",
);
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

// Seven links to our products: the first six stay, the seventh becomes text.
const eight = allScuffers;
const sevenBody =
  `<h2>Seven pieces</h2>${para(30)}` +
  eight.slice(0, 7).map((p, i) => `<p>Piece ${i + 1}: <a href="${p.path}">${p.name}</a>.</p>`).join("") +
  `<h2>More</h2>${para(30)}<h2>And more</h2>${para(30)}`;
const seven = checkDraft({ ...good, body: sevenBody }, scuffers, eight);
expect(seven.problems.length === 0, `7 links pass the check (${seven.problems.join("; ") || "no problems"})`);
expect(seven.linkedIds.length === 6 && seven.extraLinksDropped === 1, "6 links kept, 1 counted as dropped");
expect(
  !seven.draft.body.includes(`href="${eight[6].path}"`) && seven.draft.body.includes(`Piece 7: ${eight[6].name}.`),
  "the 7th link is plain text, its words stay",
);

// ── Writer with retries ─────────────────────────────────────────────────────
type Req = { messages: { role: string; content: string }[] };
let answers: object[] = [];
const calls: Req[] = [];
const fake = {
  chat: {
    completions: {
      create: async (req: Req) => {
        calls.push({ messages: req.messages.map((m) => ({ ...m })) });
        const answer = answers[calls.length - 1];
        return {
          choices: [{ finish_reason: "stop", message: { content: JSON.stringify(answer) } }],
          usage: { prompt_tokens: 3000, completion_tokens: 2000 },
        };
      },
    },
  },
} as unknown as ChatClient;
const lastAsk = (i: number) => calls[i].messages[calls[i].messages.length - 1].content;

// 368 words, as on prod 06.12.
const shortBody =
  `<h2>Start with the hoodie</h2><p>The <a href="${a.path}">pink club zip</a> costs ${a.priceLabel}.</p>` +
  `<h2>Add denim</h2><p>Pair it with <a href="${c.path}">wide jeans</a>.</p>` +
  `<h2>Swap the colour</h2><p>Or go <a href="${b.path}">grey</a>.</p>`;
const pad = (target: number) => {
  const have = countWords(shortBody);
  return `${shortBody}<p>${Array.from({ length: target - have }, () => "word").join(" ")}</p>`;
};
const short = { ...good, body: pad(368) };
const short2 = { ...good, body: pad(410) };
expect(countWords(checkDraft(short, scuffers, picked).draft.body) === 368, "the short stand-in has 368 words");

(async () => {
  answers = [bad, good];
  calls.length = 0;
  const res = await writeArticle(fake, scuffers, picked);
  expect(res.ok && calls.length === 2, "the writer succeeds on the second call");
  expect(
    calls[1].messages.length === calls[0].messages.length + 2 && lastAsk(1).includes("metaTitle is"),
    "the second call carries the first answer and the problems",
  );
  expect(Math.abs(res.usage.costUsd - 0.0088) < 1e-9, `cost adds both calls: $${res.usage.costUsd}`);

  // 368 words → the fix names the count and the target → still short → expand → done.
  answers = [short, short2, good];
  calls.length = 0;
  const res3 = await writeArticle(fake, scuffers, picked);
  expect(res3.ok && calls.length === 3, `368 words: saved after a fix and an expand (${calls.length} calls)`);
  expect(
    lastAsk(1).includes("the body has 368 words") && lastAsk(1).includes("700-1000") && lastAsk(1).includes("<h2>"),
    "the fix names the word count, the target and the structure",
  );
  expect(
    lastAsk(2).includes("still 410 words") && lastAsk(2).includes("700+") && lastAsk(2).includes("Keep every product link, every price"),
    "the third call asks to expand and keep links and prices",
  );
  expect(calls[2].messages.length === calls[1].messages.length, "the third call carries only the latest answer");
  expect(res3.ok && res3.usage.attempts === 3 && Math.abs(res3.usage.costUsd - 0.0132) < 1e-9, `cost adds three calls: $${res3.usage.costUsd}`);

  // Three short answers → no draft, and the reason says why.
  answers = [short, short, short];
  calls.length = 0;
  const res4 = await writeArticle(fake, scuffers, picked);
  expect(!res4.ok && calls.length === MAX_CALLS, `three short answers give up after ${MAX_CALLS} calls`);
  expect(
    !res4.ok && res4.problems.some((p) => p === `body has 368 words, at least ${MIN_WORDS} are needed`),
    `the reason is plain: ${!res4.ok ? res4.problems.join("; ") : ""}`,
  );

  // Seven links on the first try: saved with six, no second call.
  answers = [{ ...good, body: sevenBody }];
  calls.length = 0;
  const res5 = await writeArticle(fake, scuffers, eight);
  expect(res5.ok && calls.length === 1 && res5.check.linkedIds.length === 6, "7 links: the draft is saved with 6 on the first call");

  answers = [bad, bad, bad];
  calls.length = 0;
  const res2 = await writeArticle(fake, scuffers, picked);
  expect(!res2.ok && calls.length === MAX_CALLS, "bad answers give up after three calls");

  console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
  process.exit(failed ? 1 : 0);
})();
