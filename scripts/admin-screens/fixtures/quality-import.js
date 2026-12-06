// Fixtures for: parser, parser-collect
// Shapes follow src/app/api/admin/parser/*.
// Data follows docs/ADMIN_UX_REVIEW_2026-10.md (state of prod on 2026-10-05).

// ── helpers ──────────────────────────────────────────────────────────────────
const slug = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// ═════════════════════════════════════════════════════════════════════════════
// PARSER — config (recipes, AI & images), collect (extension page)
// ═════════════════════════════════════════════════════════════════════════════
const PARSER_CONFIG = {
  siteConfigs: [
    { id: "farfetch", name: "Farfetch", domain: "farfetch.com", enabled: true, notes: "Farfetch ships full Product JSON-LD (name, brand, image[], offers). Generic extraction handles it; add regex rules only if a field is missed." },
    { id: "ssense", name: "SSENSE", domain: "ssense.com", enabled: true, notes: "JSON-LD + OpenGraph. Usually parses with no overrides." },
    { id: "mrporter", name: "Mr Porter", domain: "mrporter.com", enabled: true, notes: "Net-a-Porter group. JSON-LD Product present.", rules: { sizes: { regex: "data-size-label=\"([^\"]+)\"" } } },
    { id: "example-single-brand", name: "Example — single-brand store", domain: "example.com", enabled: false, brandOverride: "Example Brand", notes: "Template: for a one-brand store, set Brand override and (optionally) a Gender override so every import is tagged correctly." },
  ],
  aiSettings: { enabled: true, mode: "auto", downloadImages: true },
  // The extension's whole-store choices: model, monthly limit, this month's spend (G2-48).
  aiBudget: {
    model: "gpt-4o-mini",
    monthlyBudgetUsd: 5,
    spentUsd: 1.37,
    maxUsd: 100,
    models: [
      { id: "gpt-4o-mini", label: "GPT-4o mini" },
      { id: "gpt-4.1-nano", label: "GPT-4.1 nano (cheapest)" },
      { id: "gpt-4.1-mini", label: "GPT-4.1 mini (most careful)" },
    ],
  },
  openai: { configured: true },
};

const COLLECT_STORE = "https://www.ssense.com/en-us/men/designers/lemaire";
const COLLECT_ITEMS = [
  ["Twisted Shirt", "imported", { images: 6, priceNote: "$410 as listed", variantsLinked: 1 }],
  ["Soft Twisted Shirt", "imported", { images: 5, priceNote: "$450 as listed" }],
  ["Croissant Bag", "updated", { images: 4, priceNote: "$1,190 as listed" }],
  ["Belted Cotton Trousers", "imported", { images: 5, priceNote: "$690 as listed", genderNote: "gender from the store's men section" }],
  ["Twisted Shirt", "updated", { merged: true, mergedBy: "name", mergedFields: ["retailer", "sizes"] }],
  ["Military Overshirt", "imported", { images: 7, priceNote: "$990 as listed", colorNote: "colour filter from the name" }],
  ["Boxy Wool Cardigan", "imported", { images: 4, priceNote: "€780 → $851 at 1.0911 (ECB, 2026-10-05)" }],
  ["Gift Card", "skipped", { reason: "Not a product page — no price or size on it" }],
  ["Seamless Merino Crew", "imported", { images: 5, priceNote: "$520 as listed", styleNote: "minimal — from “seamless”, “merino”" }],
  ["Egg Bag", "failed", { reason: "Page markup is over the 3 MB limit" }],
  ["Relaxed Twisted Pants", "imported", { images: 6, priceNote: "$720 as listed", brandNote: "brand read from the product name" }],
  ["Maxi Croissant Bag", "imported", { images: 4, priceNote: "$1,490 as listed", variantsLinked: 2 }],
  ["Fluid Shirt", "updated", { images: 0, priceNote: "price unchanged" }],
  ["Short Sleeve Polo", "imported", { images: 5, priceNote: "$380 as listed", warning: "Saved without price_usd, source_price — run supabase/migrations/019_product_price_usd.sql" }],
];
const collectUrl = (name, i) => `https://www.ssense.com/en-us/men/product/lemaire/${slug(name)}/${17230000 + i * 113}`;

// ═════════════════════════════════════════════════════════════════════════════
module.exports = {
  routes: {
    "GET /api/admin/parser/config": PARSER_CONFIG,
    "POST /api/admin/parser/collect": ({ body }) => {
      if (body && body.action === "plan") {
        return {
          ok: true, urls: COLLECT_ITEMS.map(([n], i) => collectUrl(n, i)), delayMs: 2500,
          robots: { parsed: true, crawlDelayMs: 2000, blocked: 3, sitemaps: ["https://www.ssense.com/sitemap.xml"] },
        };
      }
      const i = COLLECT_ITEMS.findIndex(([n], k) => collectUrl(n, k) === body.url);
      const [name, status, extra] = COLLECT_ITEMS[i] || ["", "failed", { reason: "Unknown page" }];
      return { ok: true, result: { url: body.url, status, name: status === "failed" ? undefined : name, ...extra } };
    },
  },

  pages: [
    {
      name: "parser-recipes",
      url: "/goo-studio/parser",
      after: async (page) => {
        await page.getByRole("tab", { name: /^(Site recipes|Рецепты сайтов)$/ }).click();
        await page.getByRole("button", { name: /^(Edit|Изменить)$/ }).nth(2).click();
        await page.mouse.move(1, 1);
      },
    },
    {
      name: "parser-ai",
      url: "/goo-studio/parser",
      after: async (page) => {
        await page.getByRole("tab", { name: /^(AI & images|ИИ и фото)$/ }).click();
        await page.mouse.move(1, 1);
      },
    },
    {
      name: "parser-collect-run",
      url: "/goo-studio/parser/collect",
      after: async (page) => {
        const urls = COLLECT_ITEMS.map(([n], i) => collectUrl(n, i));
        const titles = COLLECT_ITEMS.map(([n]) => `Lemaire - ${n} | SSENSE`);
        await page.evaluate(async ({ store, urls, titles }) => {
          const send = (type, id, payload) => window.postMessage({ source: "goo-collect/ext", type, id, payload }, window.location.origin);
          const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
          send("hello", 1, {});
          await sleep(150);
          send("plan", 2, { url: store, html: "<html></html>", limit: 40 });
          await sleep(400);
          for (let i = 0; i < urls.length; i++) {
            send("ingest", 10 + i, { url: urls[i], html: "<html><body>page</body></html>", pageTitle: titles[i] });
            await sleep(180);
          }
          await sleep(500);
          send("done", 99, {});
        }, { store: COLLECT_STORE, urls, titles });
        await page.getByText(/^(Finished|Готово)$/).waitFor({ timeout: 20000 });
      },
    },
  ],
};
