// What a guest sees when the site asks them to sign up (G2-90,
// docs/wiki/auth-users.md). In a fresh browser, without signing in, for each
// screen width and theme:
//
//   1. /browse — the heart on the first piece opens Clerk's sign-up window with
//      the line "Sign up to save this piece", in the site's theme;
//   2. /builder?<slot>=<piece> — "Save" opens it with "Sign up to save your look";
//   3. the AI stylist opens with no console error and no /api/stylist/usage
//      request; when the guest's free messages run out (the chat reply is faked
//      as the 429 the server sends), the message carries a button, and the
//      button opens the window with "Sign up to keep chatting".
//   4. In Ukrainian (G2-106), dark theme, both widths: the heart opens the
//      window with «Зареєструйтеся, щоб зберегти цю річ», and Clerk's own text
//      in it — the title, the Google button, the email hint — is Ukrainian too.
//
//   NODE_PATH=$(npm root -g) node scripts/guest-signup-check.mjs \
//     [--base=https://goo-fashion.com] [--map=127.0.0.1] [--shots=dir] [--look=outerwear=<piece id>]
//
// --map serves the base host from that address instead (a local `next start`
// behind HTTPS on :443): Clerk's production instance only answers its own site,
// so a build of a branch is checked under the real address. Clerk itself stays
// the real one. --shots saves a picture of each window and of the stylist.
//
// Exits 1 on any failed check. It only opens windows — it never signs up.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";

const { chromium } = createRequire(import.meta.url)("playwright");

const opt = Object.fromEntries(
  process.argv
    .slice(2)
    .filter((a) => a.startsWith("--"))
    .map((a) => {
      const at = a.indexOf("=");
      return at < 0 ? [a.slice(2), "true"] : [a.slice(2, at), a.slice(at + 1)];
    }),
);
const BASE = (opt.base || "https://goo-fashion.com").replace(/\/$/, "");
const HOST = new URL(BASE).hostname;
// A look in the address: one slot=piece pair. By default the first piece in
// /browse, so the check works on any catalogue: production's and the demo one a
// build without a database falls back to. The builder takes any piece in any
// slot.
let LOOK = opt.look || "";
const VIEWPORTS = { phone: { width: 390, height: 844 }, laptop: { width: 1280, height: 800 } };
const THEMES = ["dark", "light"];
// What the window's card should be filled with: `--surface` of each theme.
const CARD_BG = { dark: "rgb(20, 20, 20)", light: "rgb(255, 255, 255)" };

let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? "  ok  " : "  FAIL"} ${what}`);
  if (!ok) failed++;
};
if (opt.shots) mkdirSync(opt.shots, { recursive: true });

/** The open sign-up window: its subtitle and the colour of its card. */
async function readWindow(page) {
  const subtitle = page.locator(".cl-modalContent .cl-headerSubtitle").first();
  await subtitle.waitFor({ timeout: 20000 });
  return page.evaluate(() => {
    const card = document.querySelector(".cl-modalContent .cl-card");
    return {
      subtitle: document.querySelector(".cl-modalContent .cl-headerSubtitle")?.textContent?.trim(),
      cardBg: card ? getComputedStyle(card).backgroundColor : null,
    };
  });
}

async function closeWindow(page) {
  await page.keyboard.press("Escape");
  await page.locator(".cl-modalContent").waitFor({ state: "detached", timeout: 5000 }).catch(() => {});
}

async function shot(page, name) {
  if (!opt.shots) return;
  await page.waitForTimeout(800); // Clerk's window fades in
  await page.screenshot({ path: `${opt.shots}/${name}.png` });
}

(async () => {
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  const browser = await chromium.launch({
    ...(opt.map && {
      args: [`--host-resolver-rules=MAP ${HOST} ${opt.map}`],
      // The mapped host goes straight to the local server; Clerk's hosts keep
      // whatever proxy the machine uses.
      ...(proxy && { proxy: { server: proxy, bypass: HOST } }),
    }),
  });

  for (const [vpName, viewport] of Object.entries(VIEWPORTS)) {
    for (const theme of THEMES) {
      const tag = `${vpName}-${theme}`;
      console.log(`${tag}:`);
      const context = await browser.newContext({ viewport, ignoreHTTPSErrors: Boolean(opt.map) });
      await context.addInitScript((t) => {
        try {
          localStorage.setItem("goo-theme", t);
          localStorage.setItem("goo-cookie-consent", "declined");
        } catch {}
      }, theme);
      const page = await context.newPage();
      const errors = [];
      const usageCalls = [];
      page.on("pageerror", (e) => errors.push(`exception: ${e.message}`));
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      page.on("request", (r) => r.url().includes("/api/stylist/usage") && usageCalls.push(r.url()));

      // 1. The heart on a piece.
      await page.goto(`${BASE}/browse`, { waitUntil: "load", timeout: 60000 });
      await page.waitForFunction(() => window.Clerk?.loaded, null, { timeout: 30000 });
      if (!LOOK) {
        const href = await page.locator('a[href^="/product/"]').first().getAttribute("href");
        LOOK = `outerwear=${encodeURIComponent(href.slice("/product/".length))}`;
        console.log(`  (builder look: ${LOOK})`);
      }
      await page.locator('button[aria-label="Sign in to save item"]:visible').first().click();
      let w = await readWindow(page);
      check(w.subtitle === "Sign up to save this piece", `heart → "${w.subtitle}"`);
      check(w.cardBg === CARD_BG[theme], `heart → card ${w.cardBg} (want ${CARD_BG[theme]})`);
      await shot(page, `heart--${tag}`);
      await closeWindow(page);

      // 2. "Save" in the builder.
      await page.goto(`${BASE}/builder?${LOOK}`, { waitUntil: "load", timeout: 60000 });
      await page.waitForFunction(() => window.Clerk?.loaded, null, { timeout: 30000 });
      await page.getByRole("button", { name: /^Save$/ }).locator("visible=true").first().click();
      w = await readWindow(page);
      check(w.subtitle === "Sign up to save your look", `builder Save → "${w.subtitle}"`);
      check(w.cardBg === CARD_BG[theme], `builder Save → card ${w.cardBg}`);
      await shot(page, `save--${tag}`);
      await closeWindow(page);

      // 3. The stylist: no errors on opening, then the guest's limit.
      await page.goto(`${BASE}/browse`, { waitUntil: "load", timeout: 60000 });
      await page.waitForFunction(() => window.Clerk?.loaded, null, { timeout: 30000 });
      await page.waitForTimeout(2000);
      errors.length = 0;
      usageCalls.length = 0;
      await page.locator('button[aria-label="Open AI Stylist"]:visible').first().click();
      const input = page.locator('textarea[placeholder="Ask your stylist…"], input[placeholder="Ask your stylist…"]').first();
      await input.waitFor({ timeout: 10000 });
      await page.waitForTimeout(3000);
      check(errors.length === 0, `stylist opens with ${errors.length} console error(s)${errors.length ? ": " + errors.join(" | ").slice(0, 300) : ""}`);
      check(usageCalls.length === 0, `stylist opens with ${usageCalls.length} /api/stylist/usage request(s)`);

      // The server's answer to a guest out of free messages (api/stylist/chat).
      await page.route("**/api/stylist/chat", (route) =>
        route.fulfill({
          status: 429,
          contentType: "application/json",
          body: JSON.stringify({
            error: "You've reached today's free limit. Sign in to keep chatting with the stylist.",
            remaining: 0,
            limit: 5,
          }),
        }),
      );
      await input.fill("A look for a dinner");
      await input.press("Enter");
      const button = page.getByRole("button", { name: "Sign up or sign in" });
      await button.waitFor({ timeout: 10000 }).catch(() => {});
      check(await button.isVisible(), "guest limit message carries a sign-up button");
      await shot(page, `stylist-limit--${tag}`);
      if (await button.isVisible()) {
        await button.click();
        w = await readWindow(page);
        check(w.subtitle === "Sign up to keep chatting", `limit button → "${w.subtitle}"`);
        await shot(page, `chat--${tag}`);
        await closeWindow(page);
      }
      await context.close();
    }
  }

  // 4. The same window in Ukrainian.
  for (const [vpName, viewport] of Object.entries(VIEWPORTS)) {
    console.log(`${vpName}-uk:`);
    const context = await browser.newContext({ viewport, ignoreHTTPSErrors: Boolean(opt.map) });
    await context.addInitScript(() => {
      try {
        localStorage.setItem("goo-theme", "dark");
        localStorage.setItem("goo-lang", "uk");
        localStorage.setItem("goo-cookie-consent", "declined");
      } catch {}
    });
    const page = await context.newPage();
    await page.goto(`${BASE}/browse`, { waitUntil: "load", timeout: 60000 });
    await page.waitForFunction(() => window.Clerk?.loaded, null, { timeout: 30000 });
    // The heart's label for screen readers is not translated yet; any heart will do.
    await page.locator('button[aria-label="Sign in to save item"]:visible').first().click();
    const w = await readWindow(page);
    check(w.subtitle === "Зареєструйтеся, щоб зберегти цю річ", `heart → "${w.subtitle}"`);
    const text = await page.evaluate(() => {
      const q = (sel) => document.querySelector(`.cl-modalContent ${sel}`);
      return {
        title: q(".cl-headerTitle")?.textContent?.trim(),
        google: q(".cl-socialButtonsBlockButton")?.textContent?.trim(),
        email: q('input[name="emailAddress"]')?.getAttribute("placeholder"),
      };
    });
    const cyrillic = (t) => Boolean(t) && /[А-Яа-яІіЇїЄєҐґ]/.test(t) && !/[A-Za-z]{4,}/.test(t.replace(/Google|GOO-Fashion|GOO/g, ""));
    check(cyrillic(text.title), `window title "${text.title}"`);
    check(cyrillic(text.google), `Google button "${text.google}"`);
    check(cyrillic(text.email), `email hint "${text.email}"`);
    await shot(page, `heart--${vpName}-dark-uk`);
    await closeWindow(page);
    await context.close();
  }

  await browser.close();
  console.log(failed ? `${failed} check(s) failed` : "all checks passed");
  process.exit(failed ? 1 : 0);
})();
