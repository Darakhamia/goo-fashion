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

/** Set from the subscriptions module once it is loaded. */
let lapseConfig: { autoCloseFrom: string } = { autoCloseFrom: "" };

function reset() {
  resetDb();
  // Every case but the threshold one: any lapse counts as "after the release".
  lapseConfig.autoCloseFrom = ago(365 * DAY);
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
  // The payment that put the plan there, as activateSubscription logs it.
  (tables.billing_events ??= []).push({
    id: 0,
    user_id: userId,
    event_type: "payment_success",
    plan,
    invoice_id: `paid-${userId}`,
    created_at: ago(30 * DAY),
  });
}

/** What Users → plan does: Clerk changes and the admin journal gets an entry. */
function adminSetsPlan(userId: string, plan: string) {
  users.set(userId, { publicMetadata: { plan } });
  (tables.admin_audit_log ??= []).push({
    action: "user.plan_changed",
    target_id: userId,
    created_at: new Date().toISOString(),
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
  const subsLib = await import("../../src/lib/server/subscriptions");
  const { recordRenewalFailure } = subsLib;
  lapseConfig = subsLib.lapseConfig;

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
  adminSetsPlan("u2b", "premium");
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
  const lostPaid = events("u3d", "payment_success").filter((e) => e.invoice_id === lost.invoiceId).length;
  check("…once", lostPaid === 1, lostPaid);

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
  adminSetsPlan("u5", "premium");
  await runRenew();
  check("card not charged", bank.charges.length === 0, bank.charges.length);
  check("admin's plan stays", clerkPlan("u5") === "premium", clerkPlan("u5"));
  check("renewal stopped", sub("u5").status === "canceled" && sub("u5").auto_renew === false, sub("u5"));
  check("admins alerted", alerts.some((x) => x.subject.includes("plan changed by hand")));

  reset();
  givenPlan("u5b", "pro");
  adminSetsPlan("u5b", "free");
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

  // ── 6. Manager's review of PR #978 ─────────────────────────────────────────
  console.log("\n6. Review fixes");

  // 6.1 The webhook brings the failure before the cron has the bank's answer.
  reset();
  givenPlan("u6a", "basic");
  bank.chargeAnswers.push({ status: "failure" });
  bank.onCharge = async (inv) => {
    await webhook(signedWebhook(inv));
  };
  await runRenew();
  check("webhook first, then the cron: one payment_failed", events("u6a", "payment_failed").length === 1, events("u6a", "payment_failed").length);
  check("…one failure counted", sub("u6a").failed_charges === 1, sub("u6a").failed_charges);
  check(
    "…one alert naming the user",
    alerts.filter((x) => x.lines.some((l) => l.includes("u6a"))).length === 1,
    alerts.map((x) => x.subject),
  );

  // 6.2 A paid plan change whose Clerk write failed is not "changed by hand".
  reset();
  givenPlan("u6b", "basic", { current_period_end: ahead(3 * DAY) });
  const upgrade = await buy("u6b", "pro");
  const uinv = bank.invoices.get(upgrade.invoiceId!)!;
  uinv.status = "success";
  const clerk = users.get("u6b")!;
  const realSet = Object.getOwnPropertyDescriptor(clerk, "publicMetadata")!;
  Object.defineProperty(clerk, "publicMetadata", {
    get: () => ({ plan: "basic" }),
    set: () => {
      throw new Error("Clerk is down (fake)");
    },
    configurable: true,
  });
  await webhook(signedWebhook(uinv));
  Object.defineProperty(clerk, "publicMetadata", { ...realSet, value: { plan: "basic" } });
  check("paid pro, Clerk write failed: row pro, Clerk basic", sub("u6b").plan === "pro" && clerkPlan("u6b") === "basic", {
    row: sub("u6b").plan,
    clerk: clerkPlan("u6b"),
  });
  sub("u6b").current_period_end = ago(HOUR);
  await runRenew();
  check("renewal puts pro back in Clerk and charges", clerkPlan("u6b") === "pro" && bank.charges.length === 1, {
    clerk: clerkPlan("u6b"),
    charges: bank.charges.length,
  });
  check("…renewal stays on", sub("u6b").status === "active" && sub("u6b").auto_renew === true, sub("u6b"));

  reset();
  givenPlan("u6b2", "pro");
  users.set("u6b2", { publicMetadata: { plan: "basic" } }); // no admin entry, no pro payment… 
  (tables.billing_events as Row[]).length = 0; // …on record at all
  await runRenew();
  check("no payment of the row's plan on record → treated as by hand", bank.charges.length === 0 && sub("u6b2").status === "canceled");

  // 6.3 An older failed invoice arriving again is not counted again.
  reset();
  givenPlan("u6c", "basic");
  bank.chargeAnswers.push({ status: "failure" }, { status: "failure" });
  await runRenew();
  const oldFail = bank.charges[0];
  await runRenew();
  check("two daily failures → 2", sub("u6c").failed_charges === 2, sub("u6c").failed_charges);
  const before = alerts.length;
  const replay = await (await webhook(signedWebhook(oldFail))).json();
  check("webhook for the first (older) invoice → duplicate", replay.duplicate === true, replay);
  check("…still 2, no new alert", sub("u6c").failed_charges === 2 && alerts.length === before, {
    failures: sub("u6c").failed_charges,
    alerts: alerts.slice(before).map((x) => x.subject),
  });

  // 6.4 The sync does not ask about a bank subscription as if it were an invoice.
  reset();
  (tables.billing_events ??= []).push({
    id: 0,
    user_id: "u6d",
    event_type: "checkout_started",
    invoice_id: "bank-sub-1",
    detail: "monobank subscription",
    created_at: ago(HOUR),
  });
  await runSync();
  check("bank subscription checkout is not polled as an invoice", !bank.statusQueries.includes("bank-sub-1"), bank.statusQueries);

  // 6.5 Old cancelled plans are listed for a person, new ones are closed.
  reset();
  lapseConfig.autoCloseFrom = ago(2 * DAY);
  givenPlan("u6old", "pro", { auto_renew: false, current_period_end: ago(20 * DAY) });
  givenPlan("u6new", "pro", { auto_renew: false, current_period_end: ago(DAY) });
  const res6 = (await runSync()) as { lapsedInvoicePlans: { ended: Row[]; heldBack: { count: number; userIds: string[] } } };
  check("period ended after the release → closed, free", sub("u6new").status === "canceled" && clerkPlan("u6new") === "free");
  check("period ended before the release → untouched", sub("u6old").status === "active" && clerkPlan("u6old") === "pro");
  check(
    "…and listed in the sync answer",
    res6.lapsedInvoicePlans.heldBack.count === 1 && res6.lapsedInvoicePlans.heldBack.userIds[0] === "u6old",
    res6.lapsedInvoicePlans.heldBack,
  );

  // 6.6 A plan changed in the Clerk dashboard leaves no admin entry: still not charged.
  reset();
  givenPlan("u6f", "basic");
  users.set("u6f", { publicMetadata: { plan: "premium" } }); // Clerk dashboard, no journal entry
  await runRenew();
  check("mismatch with no Clerk-write error on record → treated as by hand", bank.charges.length === 0 && clerkPlan("u6f") === "premium", {
    charges: bank.charges.length,
    clerk: clerkPlan("u6f"),
  });

  reset();
  givenPlan("u6g", "basic");
  (tables.billing_events as Row[]).push({
    id: 0,
    user_id: "u6g",
    event_type: "ledger_error",
    invoice_id: "paid-u6g",
    detail: "paid and recorded, but setting the plan in Clerk failed: timeout",
    created_at: ago(30 * DAY),
  });
  adminSetsPlan("u6g", "free"); // after the failed write, the admin took the plan away
  await runRenew();
  check("Clerk-write error, then an admin change → by hand, not charged", bank.charges.length === 0 && clerkPlan("u6g") === "free");

  // 6.7 The threshold is compared as a date, whatever text form the database uses.
  reset();
  lapseConfig.autoCloseFrom = "2026-12-05T10:00:00Z";
  givenPlan("u6h", "pro", { auto_renew: false, current_period_end: "2026-12-05 11:00:00+00" });
  givenPlan("u6i", "pro", { auto_renew: false, current_period_end: "2026-12-05 09:00:00+00" });
  await runSync();
  check("ended an hour after the threshold (\"YYYY-MM-DD HH:MM+00\") → closed", sub("u6h").status === "canceled", sub("u6h").status);
  check("ended an hour before → held back", sub("u6i").status === "active", sub("u6i").status);

  stopBank();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  stopBank();
  process.exit(1);
});
