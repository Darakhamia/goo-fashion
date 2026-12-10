// G2-88: does each "Open <store> · N of M" / "Next: <store>" press in the bag open
// exactly the piece it names? A bag of three, two of them from one store, on a
// phone (the sticky bar on /cart) and at 1280 (the "Buy step" panel on /cart).
// Every press must open the labelled piece, and every piece must open once.
// Run setup.sh first (it starts the site on :3200), then:
//   NODE_PATH=<work>/pw/node_modules node scripts/site-screens/cart-open.js [--out=DIR] [--theme=light|dark]
// Exits 1 on any wrong or missing piece. --out also saves a shot of each bag.
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright-core");

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=")));
const BASE = process.env.SITE_SCREENS_URL || "http://localhost:3200";
const CHROMIUM = process.env.CHROMIUM_PATH || "/opt/pw-browsers/chromium";
const THEME = args.theme || "light";
if (args.out) fs.mkdirSync(args.out, { recursive: true });

const IMG = "https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=800&q=90";
const store = (name, url) => ({ name, url, price: 45, currency: "EUR", isOfficial: false });
// The order of the report from the live site: black tee, Cold Culture, white tee.
const BAG = [
  { id: "t-black", name: "ACG Dri-Fit Tee", brand: "Nike", color: "Black", imageUrl: IMG, price: 45, currency: "EUR",
    retailerUrl: "https://www.solebox.com/acg-tee-black", retailers: [store("Solebox", "https://www.solebox.com/acg-tee-black")] },
  { id: "cc", name: "Logo Hoodie", brand: "Cold Culture", color: "Grey", imageUrl: IMG, price: 120, currency: "EUR",
    retailerUrl: "https://coldculture.com/logo-hoodie", retailers: [store("Cold Culture", "https://coldculture.com/logo-hoodie")] },
  { id: "t-white", name: "ACG Dri-Fit Tee", brand: "Nike", color: "White", imageUrl: IMG, price: 45, currency: "EUR",
    retailerUrl: "https://www.solebox.com/acg-tee-white", retailers: [store("Solebox", "https://www.solebox.com/acg-tee-white")] },
];
// What each label promises.
const EXPECT = {
  "Open Solebox · 1 of 2": "https://www.solebox.com/acg-tee-black",
  "Open Solebox · 2 of 2": "https://www.solebox.com/acg-tee-white",
  "Open Cold Culture": "https://coldculture.com/logo-hoodie",
};

const VIEWPORTS = {
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  laptop: { viewport: { width: 1280, height: 800 } },
};

async function run(browser, vpName) {
  const ctx = await browser.newContext({ ...VIEWPORTS[vpName], colorScheme: THEME });
  await ctx.addInitScript(([bag, theme]) => {
    if (sessionStorage.getItem("cart-open-seeded")) return;
    sessionStorage.setItem("cart-open-seeded", "1");
    localStorage.setItem("goo-cookie-consent", "declined");
    localStorage.setItem("goo-theme", theme);
    localStorage.setItem("goo-cart", JSON.stringify(bag));
  }, [BAG, THEME]);
  // The stores are not reached: a stub page stands in for each.
  await ctx.route(/^https?:\/\/(?!localhost)/, (r) => r.request().resourceType() === "image"
    ? r.fulfill({ status: 200, contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#c9c3b8"/></svg>' })
    : r.fulfill({ status: 200, contentType: "text/html", body: "<title>store</title>" }));

  const page = await ctx.newPage();
  await page.goto(`${BASE}/cart`, { waitUntil: "networkidle" });
  const button = vpName === "phone"
    ? page.locator("a", { hasText: /^Next: / })
    : page.locator(':text-is("Buy step") ~ a');

  const problems = [];
  const text = (await page.locator("main").innerText()).toLowerCase();
  for (const c of ["Nike · Black", "Nike · White"]) if (!text.includes(c.toLowerCase())) problems.push(`colour line "${c}" not shown`);
  if (args.out) await page.screenshot({ path: path.join(args.out, `cart--${THEME}-${vpName}.png`), fullPage: true });

  const opened = [];
  for (let press = 0; press < 5 && (await button.count()) > 0; press++) {
    const label = vpName === "phone" ? await button.getAttribute("aria-label") : (await button.innerText()).trim();
    const [tab] = await Promise.all([ctx.waitForEvent("page"), button.click()]);
    await tab.waitForURL(/^https?:/, { timeout: 5000 }).catch(() => {});
    const url = tab.url();
    await tab.close();
    await page.bringToFront();
    await page.waitForTimeout(150);
    const ok = EXPECT[label] === url;
    console.log(`${vpName}: "${label}" → ${url} ${ok ? "ok" : `WRONG (expected ${EXPECT[label] ?? "a known label"})`}`);
    if (!ok) problems.push(`"${label}" opened ${url}`);
    opened.push(url);
  }
  for (const want of Object.values(EXPECT)) {
    const n = opened.filter((u) => u === want).length;
    if (n !== 1) problems.push(`${want} opened ${n} times`);
  }
  if ((await page.getByText(/All stores opened|Every store is open|Start over/).filter({ visible: true }).count()) === 0) problems.push("bag does not say every store is opened");
  if (args.out) await page.screenshot({ path: path.join(args.out, `cart-done--${THEME}-${vpName}.png`), fullPage: true });
  await ctx.close();
  return problems;
}

(async () => {
  const browser = await chromium.launch({ executablePath: CHROMIUM });
  let failed = false;
  for (const vp of Object.keys(VIEWPORTS)) {
    const problems = await run(browser, vp);
    console.log(problems.length ? `${vp}: FAILED\n  - ${problems.join("\n  - ")}` : `${vp}: every press opened the piece it names, each piece once`);
    failed ||= problems.length > 0;
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
