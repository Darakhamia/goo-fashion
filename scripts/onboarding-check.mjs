// Checks the onboarding rules (G2-24) and where likes are kept in the
// browser (lib/likes-storage), in plain Node:
//
//   npm run onboarding:check
//
// src/lib/onboarding.ts and src/lib/likes-storage.ts are loaded as is (Node strips the types). Exits 1 if
// any check failed, after printing every result.
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const o = await import(path.join(ROOT, "src/lib/onboarding.ts"));
const likes = await import(path.join(ROOT, "src/lib/likes-storage.ts"));

let failed = 0;
const check = (name, ok) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
  if (!ok) failed++;
};

// ── 1. safeNext: only a path on this site ───────────────────────────────────
// What URLSearchParams.get() hands over: "%09" already decoded to a tab.
const params = (raw) => new URLSearchParams(`next=${raw}`).get("next");
const offSite = [
  ["null", null],
  ["empty", ""],
  ["absolute URL", "https://evil.example/x"],
  ["protocol-relative", "//evil.example"],
  ["backslash", "/\\evil.example"],
  ["tab after slash (/%09/)", params("/%09/evil.example")],
  ["newline after slash (/%0A/)", params("/%0A/evil.example")],
  ["carriage return (/%0D/)", params("/%0D/evil.example")],
  ["NUL", params("/%00/evil.example")],
  ["space", "/ /evil.example"],
  ["dot segment to //", "/.//evil.example"],
  ["no leading slash", "evil.example"],
  ["javascript:", "javascript:alert(1)"],
];
for (const [name, value] of offSite) check(`safeNext refuses ${name}`, o.safeNext(value) === "/");

const onSite = [
  ["/builder", "/builder"],
  ["/browse?cat=tops&q=linen", "/browse?cat=tops&q=linen"],
  ["/product/abc#sizes", "/product/abc#sizes"],
  ["/", "/"],
];
for (const [value, want] of onSite) check(`safeNext keeps ${value}`, o.safeNext(value) === want);

// ── 2. Who is sent to the wizard ────────────────────────────────────────────
{
  const now = Date.parse("2026-12-08T12:00:00Z");
  const fresh = new Date(now - 5 * 60_000);
  const old = new Date(now - o.NEW_ACCOUNT_MS - 1);
  check("fresh account without an answer is sent", o.needsOnboarding(fresh, {}, now) === true);
  check("fresh account as a number (Clerk stub) is sent", o.needsOnboarding(fresh.getTime(), {}, now) === true);
  check("old account is not sent", o.needsOnboarding(old, {}, now) === false);
  check("skipped is not sent", o.needsOnboarding(fresh, { onboarding: { status: "skipped", at: "" } }, now) === false);
  check("done is not sent", o.needsOnboarding(fresh, { onboarding: { status: "done", at: "" } }, now) === false);
  check("answer kept in this browser is not sent", o.needsOnboarding(fresh, {}, now, true) === false);
  check("unknown status counts as no answer", o.needsOnboarding(fresh, { onboarding: { status: "maybe" } }, now) === true);
  check("no creation date is not sent", o.needsOnboarding(null, {}, now) === false);
}

// ── 3. Pages the gate leaves alone ──────────────────────────────────────────
for (const p of ["/welcome", "/login/factor-one", "/register", "/subscribe", "/plans", "/goo-studio/products"]) {
  check(`gate leaves ${p} alone`, o.gateApplies(p) === false);
}
for (const p of ["/", "/browse", "/builder", "/product/x"]) check(`gate applies on ${p}`, o.gateApplies(p) === true);

// ── 4. Likes kept in the browser (step 2) ──────────────────────────────────
{
  const p = likes.parseLikes;
  check("likes: nothing stored is empty", !likes.hasLikes(p(null)));
  check("likes: broken JSON is empty", !likes.hasLikes(p("{oops")));
  check("likes: a bare array is empty", !likes.hasLikes(p("[1,2]")));
  const l = p(JSON.stringify({ outfits: ["o1", 7, ""], products: ["p1", null] }));
  check("likes: only non-empty strings are kept", l.outfits.join() === "o1" && l.products.join() === "p1");
  check("likes: guest and account keys differ", likes.GUEST_LIKES_KEY !== likes.accountLikesKey("u1"));
  check("likes: two accounts' keys differ", likes.accountLikesKey("u1") !== likes.accountLikesKey("u2"));
}

if (failed) {
  console.error(`\n${failed} check(s) failed.`);
  process.exit(1);
}
console.log("\nonboarding: all checks passed.");
