// Checks the rate limiter without Upstash keys (G2-179), in plain Node — no
// Redis, no network:
//
//   npm run ratelimit:check
//
// Without the keys every limiter lets everything through. That is fine for a
// laptop, but the stylist's replies cost money per message, so for a guest the
// chat must refuse (503) instead of serving unlimited. The checks: runLimit()
// with no limiter answers `off`; a limiter that counts, or one whose Upstash
// call fails, does not; the chat route refuses guests on `off` before it
// spends anything. Exits 1 if anything failed, after printing every result.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.UPSTASH_REDIS_REST_TOKEN;
const rl = await import(path.join(ROOT, "src/lib/server/rate-limit.ts"));

let failed = 0;
const check = (name, ok, extra = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${extra ? ` — ${extra}` : ""}`);
  if (!ok) failed++;
};
const req = new Request("http://localhost/api/stylist/chat", {
  method: "POST",
  headers: { "x-forwarded-for": "203.0.113.7" },
});

// ── No keys: everything passes, and says it is off ─────────────────────────
check("rateLimitsConfigured is false without keys", rl.rateLimitsConfigured === false);
const none = await rl.runLimit(null, "203.0.113.7", 25);
check("runLimit(no limiter) lets the request through", none.allowed === true);
check("runLimit(no limiter) is marked off", none.off === true, JSON.stringify(none));
check("checkRateLimit is off", (await rl.checkRateLimit(req)).off === true);
check("checkAnonDailyLimit is off", (await rl.checkAnonDailyLimit(req)).off === true);
check(
  "checkNamedRateLimit is off",
  (await rl.checkNamedRateLimit(req, { name: "check", requests: 1, window: "1 m" })).off === true,
);
const again = await rl.runLimit(null, "x", 1);
again.allowed = false;
check("each answer is a fresh object", (await rl.runLimit(null, "x", 1)).allowed === true);

// ── A limiter that counts is never off ─────────────────────────────────────
const counting = (success) => ({
  limit: async () => ({ success, remaining: success ? 4 : 0, reset: Date.now() + 30_000 }),
});
const yes = await rl.runLimit(counting(true), "k", 5);
check("counting limiter, under the limit: allowed, not off", yes.allowed && !yes.off && yes.remaining === 4);
const no = await rl.runLimit(counting(false), "k", 5);
check("counting limiter, over the limit: refused, not off", !no.allowed && !no.off && no.retryAfterSeconds > 0);

// ── A failed Upstash call stays a plain passthrough (not off) ─────────────
const origWarn = console.warn;
console.warn = () => {};
const broken = await rl.runLimit({ limit: async () => { throw new Error("network"); } }, "k", 5);
console.warn = origWarn;
check("Upstash error: allowed, not off", broken.allowed && !broken.off);

// ── The chat route refuses guests when the limiter is off ──────────────────
const route = fs.readFileSync(path.join(ROOT, "src/app/api/stylist/chat/route.ts"), "utf8");
const guestBranch = route.indexOf("const anonDaily = await checkAnonDailyLimit(req);");
const offCheck = route.indexOf("if (anonDaily.off)", guestBranch);
const modelCall = route.indexOf("await ask(", route.indexOf("export async function POST"));
check("route checks anonDaily.off right after the guest daily check", guestBranch > 0 && offCheck > guestBranch && offCheck - guestBranch < 600);
check("that branch answers 503", /if \(anonDaily\.off\)[\s\S]{0,900}status: 503/.test(route));
check("…with English and Ukrainian text", /if \(anonDaily\.off\)[\s\S]{0,900}uk\s*\?\s*"[^"]+"[\s\S]{0,300}:\s*"[^"]+"/.test(route));
check("…before the model is called", modelCall > 0 && offCheck < modelCall);

console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);
