// Slow-phone pass (G2-102): iPhone 13, CPU ×4, Fast 3G (562.5 ms, 1.47 Mbit/s
// down). Per page: when the first card photo has loaded, when it is visible
// (every ancestor at opacity 1), LCP and CLS; how many photos were fetched and
// what the page cost in bytes by then, without scrolling (G2-104).
//
//   NODE_PATH=$(npm root -g) node scripts/db-speed/slow-phone.mjs \
//     [--base=http://localhost:3300] [--runs=3] [--photo=path.jpg] [/browse /c/tops]
//
// Against the stand (localhost), product photos live on the made-up host
// img.example.com: the script answers them itself over HTTPS with --photo,
// a prod-sized phone photo (≈640 px wide, 25–80 KB, as /_next/image serves on
// prod), so the network shares bandwidth the way it does there. Needs openssl.
// Against prod, the browser goes through HTTPS_PROXY when it is set.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import https from "node:https";
import os from "node:os";
import path from "node:path";

const { chromium, devices } = createRequire(import.meta.url)("playwright");

const args = process.argv.slice(2);
const opt = Object.fromEntries(args.filter((a) => a.startsWith("--")).map((a) => a.slice(2).split("=")));
const BASE = (opt.base || "http://localhost:3300").replace(/\/$/, "");
const RUNS = Number(opt.runs || 3);
const PAGES = args.filter((a) => !a.startsWith("--"));
if (!PAGES.length) PAGES.push("/browse", "/c/tops");
const local = /localhost|127\.0\.0\.1/.test(BASE);

let server = null;
const launch = {};
if (local) {
  if (!opt.photo) throw new Error("--photo=path.jpg is needed against the stand");
  const photo = fs.readFileSync(opt.photo);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "slow-phone-"));
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", `${dir}/k.pem`, "-out", `${dir}/c.pem`, "-days", "1", "-subj", "/CN=img.example.com"], { stdio: "ignore" });
  server = https.createServer({ key: fs.readFileSync(`${dir}/k.pem`), cert: fs.readFileSync(`${dir}/c.pem`) }, (_, res) => {
    res.writeHead(200, { "content-type": "image/jpeg", "cache-control": "no-store" });
    res.end(photo);
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  launch.args = [
    `--host-resolver-rules=MAP img.example.com 127.0.0.1:${server.address().port}`,
    "--ignore-certificate-errors",
    "--proxy-server=direct://",
    "--proxy-bypass-list=*",
  ];
} else if (process.env.HTTPS_PROXY || process.env.https_proxy) {
  launch.proxy = { server: process.env.HTTPS_PROXY || process.env.https_proxy };
}

const browser = await chromium.launch(launch);
const report = {};
for (const page of PAGES) {
  report[page] = [];
  for (let i = 0; i < RUNS; i++) {
    const ctx = await browser.newContext({ ...devices["iPhone 13"], ignoreHTTPSErrors: true });
    const tab = await ctx.newPage();
    await tab.addInitScript(() => {
      const w = window;
      w.__lcp = null; w.__cls = 0; w.__loaded = null; w.__shown = null;
      new PerformanceObserver((l) => { for (const e of l.getEntries()) w.__lcp = { t: e.startTime, tag: e.element?.tagName }; })
        .observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) w.__cls += e.value; })
        .observe({ type: "layout-shift", buffered: true });
      const tick = () => {
        const img = document.querySelector('img[data-nimg="fill"]');
        if (img?.complete && img.naturalWidth > 0) {
          let el = img, opacity = 1;
          for (; el; el = el.parentElement) opacity *= Number(getComputedStyle(el).opacity);
          w.__loaded ??= performance.now();
          if (opacity > 0.99) w.__shown = performance.now();
        }
        if (w.__shown == null) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    const cdp = await ctx.newCDPSession(tab);
    await cdp.send("Network.enable");
    const types = new Map();
    let bytes = 0, photoBytes = 0, photos = 0;
    cdp.on("Network.responseReceived", (e) => types.set(e.requestId, e.type));
    cdp.on("Network.loadingFinished", (e) => {
      bytes += e.encodedDataLength;
      if (types.get(e.requestId) === "Image") { photos++; photoBytes += e.encodedDataLength; }
    });
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 562.5, downloadThroughput: 184320, uploadThroughput: 84375 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await tab.goto(BASE + page, { waitUntil: "load", timeout: 120_000 }).catch(() => {});
    await tab.waitForFunction(() => window.__shown != null, null, { timeout: 60_000 }).catch(() => {});
    await tab.waitForTimeout(3000);
    const r = await tab.evaluate(() => ({ loaded: window.__loaded, shown: window.__shown, lcp: window.__lcp, cls: window.__cls }));
    report[page].push({
      photoLoaded: Math.round(r.loaded ?? -1),
      photoShown: Math.round(r.shown ?? -1),
      lcp: Math.round(r.lcp?.t ?? -1),
      lcpElement: r.lcp?.tag,
      cls: Number(r.cls.toFixed(3)),
      photos,
      photoKB: Math.round(photoBytes / 1024),
      totalKB: Math.round(bytes / 1024),
    });
    await ctx.close();
  }
}
await browser.close();
server?.close();

for (const [page, runs] of Object.entries(report)) {
  console.log(page);
  for (const r of runs) console.log(`  photo loaded ${r.photoLoaded} ms, shown ${r.photoShown} ms, LCP ${r.lcp} ms (${r.lcpElement}), CLS ${r.cls}, ${r.photos} photos ${r.photoKB} KB, all ${r.totalKB} KB`);
}
