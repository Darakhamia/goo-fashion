// Minimal in-memory PostgREST for the G2-51 cache check. Port 54321.
// Run: SHARP=<app>/node_modules/sharp node fake-postgrest.mjs, then start the app
// with SUPABASE_URL=http://127.0.0.1:54321 and run check.sh.
import http from "node:http";
import { createRequire } from "node:module";
const load = createRequire(import.meta.url);

const now = new Date().toISOString();
const product = (id, extra) => ({
  id, name: `Item ${id}`, brand: "Brand", category: "tops", subcategory: "T-Shirts",
  description: "", image_url: `https://img.example.com/${id}.jpg`, images: [], colors: ["Black"],
  color_images: {}, sizes: [], material: "", price_min: 10, price_max: 10, currency: "USD",
  retailers: [{ name: "shop.example.com", url: `https://shop.example.com/${id}`, price: 10, isOfficial: false }],
  is_new: false, is_saved: false, style_keywords: [], gender: "unisex", created_at: now, updated_at: now,
  variant_group_id: null, color_hex: null, is_group_primary: null, crop_data: null, color_group_ids: [],
  bg_color: null, source_price: null, source_currency: null, fx_rate: null, fx_date: null, gtin: null, mpn: null, sku: null,
  ...extra,
});

const db = {
  products: [product("p1"), product("p2"), product("p3"), product("p4", { name: "Slim Denim Jeans", subcategory: null, image_url: "http://127.0.0.1:54321/img.png" })],
  category_groups: [{ id: "tops", label: "Tops", sort_order: 1 }],
  category_subcategories: [{ id: 1, group_id: "tops", label: "T-Shirts", value: "tops", sort_order: 1 }],
  retailer_domains: [{ domain: "shop.example.com", name: "Shop Official", is_official: true }],
  color_groups: [],
};

function parseVal(v) {
  if (v === "null") return null;
  if (v === "true") return true;
  if (v === "false") return false;
  return v.replace(/^"|"$/g, "");
}
function filters(sp) {
  const out = [];
  for (const [k, v] of sp) {
    if (["select", "order", "limit", "offset", "columns", "on_conflict"].includes(k)) continue;
    const m = /^(not\.)?(eq|neq|in|is|gt|gte|lt|lte|ilike|like)\.(.*)$/.exec(v);
    if (!m) continue;
    const [, not, op, raw] = m;
    out.push((row) => {
      const a = row[k];
      let r;
      if (op === "eq") r = String(a) === String(parseVal(raw));
      else if (op === "neq") r = String(a) !== String(parseVal(raw));
      else if (op === "is") r = a === parseVal(raw) || (a === undefined && parseVal(raw) === null);
      else if (op === "in") r = raw.slice(1, -1).split(",").map(parseVal).map(String).includes(String(a));
      else r = true;
      return not ? !r : r;
    });
  }
  return (row) => out.every((f) => f(row));
}

const log = [];
let PNG;
load(process.env.SHARP)({ create: { width: 64, height: 64, channels: 3, background: { r: 230, g: 40, b: 40 } } }).png().toBuffer().then((b) => (PNG = b));
http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const u = new URL(req.url, "http://x");
    const table = u.pathname.replace(/^\/rest\/v1\//, "");
    if (u.pathname === "/img.png") { res.writeHead(200, { "content-type": "image/png" }); res.end(PNG); return; }
    if (u.pathname === "/__log") { res.end(JSON.stringify(log)); return; }
    if (u.pathname === "/__db") { res.end(JSON.stringify(db.products.map(p => ({ id: p.id, variant_group_id: p.variant_group_id, subcategory: p.subcategory, retailers: p.retailers, bg_color: p.bg_color })))); return; }
    log.push(`${req.method} ${table}${u.search}`);
    const rows = db[table] ?? (db[table] = []);
    const match = filters(u.searchParams);
    const single = (req.headers.accept || "").includes("vnd.pgrst.object");
    const send = (data, status = 200, headers = {}) => {
      res.writeHead(status, { "content-type": "application/json", ...headers });
      res.end(JSON.stringify(single ? (Array.isArray(data) ? data[0] ?? null : data) : data));
    };
    if (req.method === "GET" || req.method === "HEAD") {
      let out = rows.filter(match);
      const range = req.headers.range;
      let from = 0, to = out.length - 1;
      if (range) { const [a, b] = range.split("-").map(Number); from = a; to = Math.min(b, out.length - 1); }
      const offset = Number(u.searchParams.get("offset") || 0);
      const limit = u.searchParams.get("limit");
      if (u.searchParams.has("offset") || limit) { from = offset; to = limit ? Math.min(offset + Number(limit) - 1, out.length - 1) : out.length - 1; }
      const total = out.length;
      out = out.slice(from, to + 1);
      if (single && !out.length) return send({ code: "PGRST116", message: "no rows" }, 406);
      return send(out, 200, { "content-range": `${from}-${from + out.length - 1}/${total}` });
    }
    const payload = body ? JSON.parse(body) : {};
    if (req.method === "PATCH") {
      const hit = rows.filter(match);
      for (const r of hit) Object.assign(r, payload);
      return send(hit);
    }
    if (req.method === "POST") {
      const list = Array.isArray(payload) ? payload : [payload];
      rows.push(...list);
      return send(list, 201);
    }
    if (req.method === "DELETE") {
      const keep = rows.filter((r) => !match(r));
      const gone = rows.filter(match);
      db[table] = keep;
      return send(gone);
    }
    send([]);
  });
}).listen(54321, () => console.log("fake postgrest on 54321"));
