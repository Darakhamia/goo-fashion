/**
 * Renewal by invoice + saved card (road 2–3), run end to end on a stand-in
 * monobank. No money moves, no keys and no database are needed:
 *
 *   npx tsx --tsconfig scripts/billing-check/tsconfig.json scripts/billing-check/run.ts
 *
 * The real route handlers (`cron/renew`, `cron/sync`, `webhook`, `checkout`,
 * `cancel`) and the real lib/server billing code run against:
 *   - fake-monobank.ts — an HTTP server that plays monobank: invoices, saved
 *     cards, charges whose answer each case chooses, signed webhooks;
 *   - fakes/supabase.ts — the tables in memory;
 *   - fakes/clerk.ts — users and their plan;
 *   - fakes/alerts.ts, fakes/health.ts — alerts are collected, not mailed.
 * The tsconfig next to this file swaps the modules in.
 *
 * Each case is one of the five G2-49 problems. The script prints every check
 * and exits non-zero if one fails. Run it after changing anything in
 * src/lib/server/subscriptions.ts, invoice-payments.ts or src/app/api/billing/.
 */
import { bank, signedWebhook, startBank, stopBank } from "./fake-monobank";
import { hooks, resetDb, tables } from "./fakes/supabase";
import { session, users } from "./fakes/clerk";
import { sent as alerts } from "./fakes/alerts";

const CRON_SECRET = "billing-check-secret";
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
const ahead = (ms: number) => new Date(Date.now() + ms).toISOString();

let failed = 0;
let passed = 0;
function check(what: string, ok: boolean, got?: unknown) {
  if (ok) {
    passed++;
    console.log(`  ok   ${what}`);
  } else {
    failed++;
    console.log(`  FAIL ${what}${got === undefined ? "" : ` — got ${JSON.stringify(got)}`}`);
  }
}

type Row = Record<string, unknown>;
const subs = () => (tables.subscriptions ?? []) as Row[];
const sub = (userId: string) => subs().find((r) => r.user_id === userId) as Row;
const events = (userId: string, type?: string) =>
  ((tables.billing_events ?? []) as Row[]).filter((e) => e.user_id === userId && (!type || e.event_type === type));
const clerkPlan = (userId: string) => users.get(userId)?.publicMetadata.plan;

function reset() {
  resetDb();
  bank.reset();
  users.clear();
  alerts.length = 0;
  hooks.beforeUpdate = undefined;
  session.userId = null;
}

/** A paid plan on the invoice + saved-card road. */
function givenPlan(userId: string, plan: string, row: Partial<Row> = {}) {
  users.set(userId, { publicMetadata: { plan } });
  bank.wallets.set(userId, [{ cardToken: `tok-${userId}`, maskedPan: "4444****1111", expDate: "1229" }]);
  (tables.subscriptions ??= []).push({
    user_id: userId,
    plan,
    status: "active",
    ccy: 980,
    amount: { basic: 39900, pro: 99900, premium: 179900 }[plan] ?? 0,
    card_token: `tok-${userId}`,
    masked_pan: "4444****1111",
    wallet_id: userId,
    last_invoice_id: `paid-${userId}`,
    current_period_end: ago(HOUR),
    auto_renew: true,
    failed_charges: 0,
    mono_subscription_id: null,
    billing_interval: "1m",
    created_at: ago(40 * DAY),
    updated_at: ago(30 * DAY),
    ...row,
  });
}

async function main() {
  const base = await startBank();
  process.env.MONOBANK_API_BASE = base;
  process.env.MONOBANK_TOKEN = "fake-token";
  process.env.CRON_SECRET = CRON_SECRET;
  process.env.NEXT_PUBLIC_SITE_URL = "https://goo.test";

  // After the env is set: monobank.ts reads it when it loads.
  const renew = (await import("../../src/app/api/billing/cron/renew/route")).GET;
  const sync = (await import("../../src/app/api/billing/cron/sync/route")).GET;
  const webhook = (await import("../../src/app/api/billing/webhook/route")).POST;
  const checkout = (await import("../../src/app/api/billing/checkout/route")).POST;
  const cancel = (await import("../../src/app/api/billing/cancel/route")).POST;
  const { recordRenewalFailure } = await import("../../src/lib/server/subscriptions");

  const cron = (path: string) =>
    new Request(`https://goo.test/api/billing/cron/${path}`, { headers: { authorization: `Bearer ${CRON_SECRET}` } });
  const runRenew = async () => (await renew(cron("renew"))).json();
  const runSync = async () => (await sync(cron("sync"))).json();
  const buy = async (userId: string, plan: string) => {
    session.userId = userId;
    const res = await checkout(new Request("https://goo.test/api/billing/checkout", {
      method: "POST",
      body: JSON.stringify({ plan }),
    }));
    return (await res.json()) as { invoiceId?: string; error?: string };
  };

  // ── 1. A failed charge is charged again ────────────────────────────────────
  console.log("\n1. Failed renewal is retried (past_due is charged again)");
  reset();
  givenPlan("u1", "basic");
  bank.chargeAnswers.push({ status: "failure", failureReason: "insufficient funds" });
  await runRenew();
  check("first charge failed → past_due, 1 failure", sub("u1").status === "past_due" && sub("u1").failed_charges === 1, sub("u1"));
  check("plan kept while past_due", clerkPlan("u1") === "basic");
  await runRenew();
  check("next run charges the card again", bank.charges.length === 2, bank.charges.length);
  check("retry succeeded → active, failures reset", sub("u1").status === "active" && sub("u1").failed_charges === 0, sub("u1"));
  check("period extended into the future", String(sub("u1").current_period_end) > new Date().toISOString());
  check("plan still basic", clerkPlan("u1") === "basic");

  reset();
  givenPlan("u1b", "pro");
  bank.chargeAnswers.push({ status: "failure" }, { status: "failure" }, { status: "failure" });
  await runRenew();
  await runRenew();
  await runRenew();
  check("three failures in a row → canceled", sub("u1b").status === "canceled" && sub("u1b").failed_charges === 3, sub("u1b"));
  check("three failures → plan free", clerkPlan("u1b") === "free", clerkPlan("u1b"));
  await runRenew();
  check("a canceled row is not charged any more", bank.charges.length === 3, bank.charges.length);

  // ── 2. A cancelled plan ends ───────────────────────────────────────────────
  console.log("\n2. Cancelled plan ends when its period is over");
  reset();
  givenPlan("u2", "pro", { current_period_end: ahead(5 * DAY) });
  session.userId = "u2";
  await cancel();
  check("cancel turns renewal off", sub("u2").auto_renew === false);
  await runSync();
  check("period not over yet → plan kept", sub("u2").status === "active" && clerkPlan("u2") === "pro");
  sub("u2").current_period_end = ago(HOUR);
  await runSync();
  check("period over → row canceled", sub("u2").status === "canceled", sub("u2").status);
  check("period over → plan free", clerkPlan("u2") === "free", clerkPlan("u2"));
  check("ended logged once", events("u2", "canceled").filter((e) => e.status === "ended").length === 1);
  await runRenew();
  check("no charge for a cancelled plan", bank.charges.length === 0, bank.charges.length);

  reset();
  givenPlan("u2b", "pro", { auto_renew: false });
  users.set("u2b", { publicMetadata: { plan: "premium" } }); // set by hand in Users
  await runRenew();
  check("daily run ends it too (no hourly task)", sub("u2b").status === "canceled");
  check("a plan set by hand is not reset to free", clerkPlan("u2b") === "premium", clerkPlan("u2b"));

  // ── 3. An abandoned plan change does not stop renewal ──────────────────────
  console.log("\n3. Abandoned plan change keeps the plan renewing");
  reset();
  givenPlan("u3", "basic", { current_period_end: ahead(3 * DAY) });
  const change = await buy("u3", "premium");
  check("checkout opened an invoice", !!change.invoiceId, change);
  check("row still active basic while the invoice is unpaid", sub("u3").status === "active" && sub("u3").plan === "basic", sub("u3"));
  sub("u3").current_period_end = ago(HOUR);
  await runRenew();
  check("basic renewed as usual", bank.charges.length === 1 && sub("u3").plan === "basic" && sub("u3").status === "active");

  reset();
  givenPlan("u3b", "basic", { current_period_end: ahead(3 * DAY) });
  const paidChange = await buy("u3b", "pro");
  const inv = bank.invoices.get(paidChange.invoiceId!)!;
  inv.status = "success";
  await webhook(signedWebhook(inv));
  check("paid plan change → pro", sub("u3b").plan === "pro" && clerkPlan("u3b") === "pro", sub("u3b"));
  check("logged as a new payment", events("u3b", "payment_success").at(-1)?.kind === "initial");

  reset();
  givenPlan("u3c", "basic", { current_period_end: ahead(3 * DAY) });
  const failedChange = await buy("u3c", "pro");
  const finv = bank.invoices.get(failedChange.invoiceId!)!;
  finv.status = "failure";
  await webhook(signedWebhook(finv));
  check("failed plan change is not a renewal failure", sub("u3c").status === "active" && sub("u3c").failed_charges === 0, sub("u3c"));
  check("…and leaves the plan", clerkPlan("u3c") === "basic");

  reset();
  givenPlan("u3d", "basic", { current_period_end: ahead(3 * DAY) });
  const lost = await buy("u3d", "pro");
  bank.invoices.get(lost.invoiceId!)!.status = "success"; // paid, webhook lost
  await runSync();
  check("hourly sync applies a paid plan change whose webhook was lost", sub("u3d").plan === "pro" && clerkPlan("u3d") === "pro", sub("u3d"));
  await runSync();
  check("…once", events("u3d", "payment_success").length === 1, events("u3d", "payment_success").length);

  reset();
  givenPlan("u3e", "basic", { current_period_end: ahead(3 * DAY), auto_renew: false });
  const again = await buy("u3e", "basic");
  const ainv = bank.invoices.get(again.invoiceId!)!;
  ainv.status = "success";
  await webhook(signedWebhook(ainv));
  check("buying again after a cancel turns renewal back on", sub("u3e").auto_renew === true, sub("u3e"));

  reset();
  const first = await buy("u3f", "basic");
  check("a first purchase still leaves a pending row", sub("u3f")?.status === "pending" && sub("u3f")?.last_invoice_id === first.invoiceId);

  // ── 4. A failure counts once ───────────────────────────────────────────────
  console.log("\n4. One failed charge counts once (cron + webhook)");
  reset();
  givenPlan("u4", "basic");
  bank.chargeAnswers.push({ status: "failure", failureReason: "card expired" });
  await runRenew();
  const charge = bank.charges[0];
  const alertsBefore = alerts.length;
  const res = await (await webhook(signedWebhook(charge))).json();
  check("webhook with the same failure is a duplicate", res.duplicate === true, res);
  check("failures still 1", sub("u4").failed_charges === 1, sub("u4").failed_charges);
  check("one payment_failed event", events("u4", "payment_failed").length === 1, events("u4", "payment_failed").length);
  check("no second alert", alerts.length === alertsBefore, alerts.slice(alertsBefore).map((a) => a.subject));

  reset();
  givenPlan("u4b", "basic", { failed_charges: 2, status: "past_due" });
  bank.chargeAnswers.push({ status: "failure" });
  await runRenew();
  const lastAlerts = alerts.length;
  await webhook(signedWebhook(bank.charges[0]));
  check("the third failure, then its webhook: no 'First payment failed'", alerts.length === lastAlerts, alerts.slice(lastAlerts).map((a) => a.subject));
  check("…failures stay 3", sub("u4b").failed_charges === 3 && sub("u4b").status === "canceled", sub("u4b"));

  reset();
  givenPlan("u4c", "basic");
  bank.chargeAnswers.push({ status: "processing" });
  await runRenew();
  const pending = bank.charges[0];
  check("bank still processing → nothing counted yet", sub("u4c").failed_charges === 0);
  pending.status = "failure";
  await webhook(signedWebhook(pending));
  await webhook(signedWebhook(pending));
  check("failure that arrives by webhook only, twice → counted once", sub("u4c").failed_charges === 1, sub("u4c").failed_charges);

  reset();
  givenPlan("u4d", "basic");
  const [a, b] = await Promise.all([recordRenewalFailure("u4d", "chg-x"), recordRenewalFailure("u4d", "chg-x")]);
  check("cron and webhook at the same moment → counted once", sub("u4d").failed_charges === 1 && a.recorded !== b.recorded, {
    failures: sub("u4d").failed_charges,
    a,
    b,
  });

  // ── 5. A plan changed by hand is not put back ──────────────────────────────
  console.log("\n5. Plan changed by hand in Users is not reverted by renewal");
  reset();
  givenPlan("u5", "basic");
  users.set("u5", { publicMetadata: { plan: "premium" } });
  await runRenew();
  check("card not charged", bank.charges.length === 0, bank.charges.length);
  check("admin's plan stays", clerkPlan("u5") === "premium", clerkPlan("u5"));
  check("renewal stopped", sub("u5").status === "canceled" && sub("u5").auto_renew === false, sub("u5"));
  check("admins alerted", alerts.some((x) => x.subject.includes("plan changed by hand")));

  reset();
  givenPlan("u5b", "pro");
  users.set("u5b", { publicMetadata: { plan: "free" } });
  await runRenew();
  check("plan taken away by hand → not charged, stays free", bank.charges.length === 0 && clerkPlan("u5b") === "free");

  reset();
  givenPlan("u5c", "basic", { failed_charges: 2, status: "past_due" });
  // The admin changes the plan while the third charge is under way.
  bank.chargeAnswers.push({ status: "failure" });
  hooks.beforeUpdate = (t) => {
    if (t === "subscriptions" && sub("u5c").failed_charges === 2) users.set("u5c", { publicMetadata: { plan: "premium" } });
  };
  await runRenew();
  check("giving up after 3 failures leaves a hand-set plan", clerkPlan("u5c") === "premium", clerkPlan("u5c"));

  stopBank();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  stopBank();
  process.exit(1);
});
