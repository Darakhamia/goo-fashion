// Fixtures for: duplicates, parser, parser-collect
// Shapes follow src/app/api/admin/{duplicates,parser/*}.
// Data follows docs/ADMIN_UX_REVIEW_2026-10.md (state of prod on 2026-10-05).
const { products, IMG, TOTAL_PRODUCTS } = require("./catalog");

// ── helpers ──────────────────────────────────────────────────────────────────
function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function uid(seed) {
  const a = hash(seed).toString(16).padStart(8, "0");
  const b = hash(seed + "|b").toString(16).padStart(8, "0");
  const c = hash(seed + "|c").toString(16).padStart(8, "0");
  return `${a}-${b.slice(0, 4)}-4${b.slice(5, 8)}-a${c.slice(1, 4)}-${c}${a.slice(0, 4)}`;
}
const slug = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const byName = (name, hex) => products.find((p) => p.name === name && (!hex || p.colorHex === hex));
const idOf = (name) => (byName(name) ? byName(name).id : uid("p:" + name));

// ═════════════════════════════════════════════════════════════════════════════
// DUPLICATES — /api/admin/duplicates
// "1 item held as 2 cards", 11 mixed colour groups (Osiris G2 as 4 models),
// 15 colourway proposals ("Group all (15)").
// ═════════════════════════════════════════════════════════════════════════════
const STORE_HOST = {
  SSENSE: "www.ssense.com", Farfetch: "www.farfetch.com", "Mr Porter": "www.mrporter.com", Zalando: "www.zalando.co.uk",
  "END.": "www.endclothing.com", "size?": "www.size.co.uk", Zara: "www.zara.com", "Nike": "www.nike.com",
  "adidas": "www.adidas.co.uk", Selfridges: "www.selfridges.com", "Browns": "www.brownsfashion.com", Tactics: "www.tactics.com",
  "Acne Studios": "www.acnestudios.com", Converse: "www.converse.com", "Steve Madden": "www.stevemadden.com",
};
function card(brand, name, color, hex, store, price, o = {}) {
  const id = o.id || uid(`card:${brand}:${name}:${color}:${store}`);
  const host = STORE_HOST[store] || "www." + slug(store) + ".com";
  const url = `https://${host}/product/${slug(brand)}-${slug(name)}-${slug(color)}/${(hash(id) % 9000000) + 1000000}`;
  const stores = (o.stores || [[store, price, !!o.official]]).map(([s, pr, off]) => ({
    name: s, url: s === store ? url : `https://${STORE_HOST[s] || "www." + slug(s) + ".com"}/p/${slug(name)}-${slug(color)}`,
    price: pr, currency: "USD", isOfficial: !!off,
  }));
  return {
    id, name, brand, category: o.category || null, color, image: IMG(id, hex, o.label || name.split(" ").slice(-1)[0]),
    priceMin: Math.min(...stores.map((s) => s.price)), sourceUrl: url, createdAt: o.createdAt || "2026-09-21T10:14:00Z",
    groupSize: o.groupSize ?? 0, stores,
  };
}
const fromCatalog = (name, hex, color, store, o = {}) => {
  const p = byName(name, hex);
  return card(p.brand, p.name, color, hex, store, p.priceMin, { id: p.id, category: p.category, label: p.subcategory, createdAt: p.createdAt, ...o });
};

const dupGroup = (() => {
  const a = card("Fear of God", "Essentials Fleece Hoodie", "Light Heather Oatmeal", "#d6cfc2", "SSENSE", 100, { category: "tops", label: "Hoodies", createdAt: "2026-08-14T09:02:00Z", id: idOf("Essentials Fleece Hoodie") });
  const b = card("Fear of God", "ESSENTIALS Fleece Hoodie", "Light Heather Oatmeal", "#d6cfc2", "END.", 95, { category: "tops", label: "Hoodies", createdAt: "2026-09-30T16:41:00Z" });
  return { keepId: a.id, reasons: { [b.id]: "name" }, products: [a, b] };
})();

const osiris = [
  ["#000000", "Black/Black/Black"], ["#ffffff", "White/Grey/Black"], ["#7f1d1d", "Burgundy"], ["#1d4ed8", "Royal/White"],
].map(([hex, color]) => [fromCatalog("G2 Skate Shoe", hex, color, "Tactics", { groupSize: 4, category: "footwear" })]);

const mixedGroups = [
  { groupId: "vg-osiris", families: osiris },
  { groupId: "vg-zara-tee", families: [
    [
      fromCatalog("ATHLETICZ OVERSIZED T-SHIRT", "#e8e4dc", "Ecru", "Zara", { groupSize: 4 }),
      fromCatalog("ATHLETICZ OVERSIZED T-SHIRT", "#1c1c1c", "Black", "Zara", { groupSize: 4 }),
      fromCatalog("ATHLETICZ OVERSIZED T-SHIRT", "#6b7a5e", "Khaki", "Zara", { groupSize: 4 }),
    ],
    [card("ZARA", "TEXTURED KNIT POLO SHIRT", "Mink", "#a39382", "Zara", 35.9, { groupSize: 4 })],
  ] },
  { groupId: "vg-acne-face", families: [
    [fromCatalog("Face Patch Crew Neck Sweater", "#93c5fd", "Pale Blue", "SSENSE", { groupSize: 3 })],
    [card("Acne Studios", "Face Logo Rib Beanie", "Pale Blue", "#a5c8f0", "SSENSE", 140, { groupSize: 3 }), card("Acne Studios", "Face Logo Rib Beanie", "Black", "#111111", "SSENSE", 140, { groupSize: 3 })],
  ] },
  { groupId: "vg-pegasus", families: [
    [fromCatalog("Chaussure de running Pegasus 41 pour homme", "#f3f4f6", "Blanc/Noir", "Nike", { groupSize: 2 })],
    [card("Nike", "Chaussure de running Vomero 18 pour homme", "Noir/Anthracite", "#1f2937", "Nike", 160, { groupSize: 2 })],
  ] },
  { groupId: "vg-firebird", families: [
    [fromCatalog("Adicolor Classics Firebird Track Top | Size: XL", "#111827", "Black", "adidas", { groupSize: 3 })],
    [card("adidas Originals", "Adicolor Classics Firebird Track Pant", "Black", "#111827", "adidas", 70, { groupSize: 3 }), card("adidas Originals", "Adicolor Classics Firebird Track Pant", "Collegiate Navy", "#1e2a4a", "adidas", 70, { groupSize: 3 })],
  ] },
  { groupId: "vg-shai", families: [
    [fromCatalog("SHAI 001 Lace Up 'Cheetah'", "#d97706", "Cheetah", "Converse", { groupSize: 2 })],
    [card("Converse", "Chuck 70 Vintage Canvas Hi", "Parchment", "#efe6d2", "Converse", 90, { groupSize: 2 })],
  ] },
  { groupId: "vg-jenna", families: [
    [fromCatalog("Jenna Thong Platform Sandal", "#c2410c", "Cognac", "Steve Madden", { groupSize: 3 })],
    [card("Steve Madden", "Bigmona Platform Slide", "Black", "#111111", "Steve Madden", 99, { groupSize: 3 }), card("Steve Madden", "Bigmona Platform Slide", "Bone", "#e7e1d4", "Steve Madden", 99, { groupSize: 3 })],
  ] },
  { groupId: "vg-rockstud", families: [
    [fromCatalog("Rockstud Leather Belt", "#000000", "Nero", "Farfetch", { groupSize: 2 })],
    [card("Valentino Garavani", "Rockstud Leather Bracelet", "Nero", "#0b0b0b", "Farfetch", 390, { groupSize: 2 })],
  ] },
  { groupId: "vg-courreges", families: [
    [fromCatalog("Reedition Vinyl Jacket", "#f8fafc", "Heritage White", "SSENSE", { groupSize: 2 })],
    [card("Courreges", "Reedition Vinyl Mini Skirt", "Heritage White", "#f1f5f9", "SSENSE", 450, { groupSize: 2 })],
  ] },
  { groupId: "vg-moncler", families: [
    [fromCatalog("Maya Short Down Jacket", "#0b1120", "Navy", "Mr Porter", { groupSize: 3 })],
    [card("Moncler", "Grenoble Logo-Appliquéd Fleece Gilet", "Navy", "#111a33", "Mr Porter", 895, { groupSize: 3 }), card("Moncler", "Grenoble Logo-Appliquéd Fleece Gilet", "Ivory", "#f5f0e6", "Mr Porter", 895, { groupSize: 3 })],
  ] },
  { groupId: "vg-cdg", families: [
    [fromCatalog("Heart Logo Tee", "#ffffff", "White", "Browns", { groupSize: 2 })],
    [card("Comme des Garçons Play", "x Converse Chuck 70 Heart Hi", "Black", "#111111", "Browns", 150, { groupSize: 2 })],
  ] },
];

const cw = (brand, name, store, price, list, o = {}) => {
  const products2 = list.map(([color, hex, st, pr, extra], i) =>
    card(brand, name, color, hex, st || store, pr ?? price, { category: o.category, label: o.label, groupSize: (extra && extra.groupSize) || 0, createdAt: `2026-09-${String(10 + i).padStart(2, "0")}T12:00:00Z` }));
  return { leadId: products2[0].id, products: products2 };
};
const colourways = [
  cw("Purple Brand", "P001 Skinny Jeans", "Farfetch", 285, [["Black Wash", "#1f2937"], ["Indigo Resin", "#28365a", "Mr Porter", 295]], { label: "Jeans" }),
  cw("Comme des Garçons Play", "Heart Logo Tee", "Browns", 120, [["White", "#ffffff"], ["Black", "#111111", "SSENSE", 115], ["Navy", "#1e2a4a", "SSENSE", 115]], { label: "T-Shirts" }),
  cw("Stance", "STENCIL ICON SOCK 3 PACK", "Zalando", 36, [["Black", "#111827"], ["White", "#f5f5f5", "END.", 34]], { label: "Socks" }),
  cw("Moncler", "Maya Short Down Jacket", "Mr Porter", 1650, [["Navy", "#0b1120", null, null, { groupSize: 1 }], ["Black", "#050505", "Farfetch", 1595]], { label: "Puffers" }),
  cw("Arket", "Wool Blend Blazer", "Zalando", 199, [["Dark Grey", "#57534e"], ["Beige", "#c8b89c"]], { label: "Blazers" }),
  cw("COS", "Relaxed Linen Shirt", "Zalando", 89, [["White", "#f5f5f0"], ["Light Blue", "#bcd3ea"], ["Black", "#111111"]], { label: "Shirts" }),
  cw("Our Legacy", "Box Shirt", "END.", 260, [["Ecru Voile", "#ece6d6"], ["Black Voile", "#111111", "SSENSE", 265]], { label: "Shirts" }),
  cw("Lemaire", "Twisted Shirt", "SSENSE", 410, [["Mastic", "#d8cbb0"], ["Dark Chocolate", "#3b2a20", "Mr Porter", 420]], { label: "Shirts" }),
  cw("Toteme", "Signature Wool Coat", "Farfetch", 890, [["Camel", "#c19a6b"], ["Oatmeal", "#d6cfc2", "Selfridges", 870]], { label: "Coats" }),
  cw("Converse", "Chuck 70 Vintage Canvas Hi", "size?", 90, [["Black", "#111111"], ["Parchment", "#efe6d2", "Converse", 90, { groupSize: 2 }]], { label: "Sneakers" }),
  cw("New Balance", "550", "END.", 120, [["White/Green", "#e8f0e6"], ["White/Grey", "#e5e7eb", "size?", 115], ["Sea Salt/Navy", "#e9e4d8", "size?", 115]], { label: "Sneakers" }),
  cw("Salomon", "XT-6", "END.", 200, [["Black/Phantom", "#111111"], ["Vanilla Ice/Almond Milk", "#ece3cf", "SSENSE", 210]], { label: "Sneakers" }),
  cw("Asics", "Gel-Kayano 14", "size?", 150, [["Cream/Pure Silver", "#ede8dc"], ["Black/Pure Silver", "#1c1c1c", "END.", 160]], { label: "Sneakers" }),
  cw("Stüssy", "Basic Stüssy Tee", "END.", 50, [["Black", "#111111"], ["Natural", "#efe8da", "Selfridges", 55]], { label: "T-Shirts" }),
  cw("Carhartt WIP", "Hooded Chase Sweatshirt", "END.", 120, [["Ash Heather", "#b5b5b5"], ["Black/Gold", "#151515", "Zalando", 115], ["Misty Sky", "#a8bfd6", "Zalando", 115]], { label: "Hoodies" }),
];
const DUPES = { scanned: TOTAL_PRODUCTS, dismissalsAvailable: true, groups: [dupGroup], mixedGroups, colourways };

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
    "GET /api/admin/duplicates": DUPES,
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
