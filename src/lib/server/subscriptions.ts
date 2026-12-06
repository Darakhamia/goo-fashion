import { clerkClient } from "@clerk/nextjs/server";
import { supabase } from "@/lib/supabase";
import { coercePlan, DEFAULT_PLAN, BILLING_CCY, type PlanId } from "@/lib/plans";
import { coerceInterval, periodAmountMinor, periodEnd, type BillingInterval } from "@/lib/server/billing-terms";
import { forgetUserScan } from "@/lib/server/user-scan";

/**
 * Subscription ledger backing monobank billing.
 *
 * The source of truth for *access* is Clerk publicMetadata.plan (see
 * require-plan.ts). This module keeps that in sync with the billing state in
 * Supabase and stores the tokenized card used for monthly auto-renewal.
 */

export type SubscriptionStatus = "pending" | "active" | "past_due" | "canceled";

export interface SubscriptionRow {
  user_id: string;
  plan: PlanId;
  status: SubscriptionStatus;
  ccy: number;
  amount: number;
  card_token: string | null;
  masked_pan: string | null;
  wallet_id: string | null;
  last_invoice_id: string | null;
  current_period_end: string | null;
  auto_renew: boolean;
  failed_charges: number;
  /** The monobank subscription this plan runs on; null for invoice + saved card. Absent before migration 028. */
  mono_subscription_id?: string | null;
  /** '1m' for every real plan, '1d' for the goo-studio test (billing-terms.ts). Absent before migration 029. */
  billing_interval?: string;
  created_at: string;
  updated_at: string;
}

function db() {
  if (!supabase) {
    throw new Error("Supabase is not configured — set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  }
  return supabase;
}

export type BillingEventType =
  | "checkout_started"
  | "payment_success"
  | "payment_failed"
  | "canceled"
  /** The ledger and the entitlement disagree — money moved, the row did not. */
  | "ledger_error"
  /** Active subscription with no saved card: it can never come up for renewal. */
  | "card_token_missing"
  /** A previously missing card token was recovered by the daily sweep. */
  | "card_token_recovered"
  /** A renewal the cron declined to attempt, with the reason. */
  | "renewal_skipped"
  /** Heartbeat: the renewal cron actually executed. Absence is the signal. */
  | "cron_run"
  /** The cron was reachable but CRON_SECRET is unset, so it can only 401. */
  | "cron_misconfigured";

/**
 * Append a row to the billing_events audit log.
 *
 * Best-effort by design — logging must never break a payment — but "best
 * effort" is not the same as "silent". A missing table or a rejected insert
 * used to leave no trace at all: supabase-js reports those in the returned
 * `error` rather than by throwing, and the old `catch {}` only covered throws,
 * so the audit log could be entirely absent with nothing to say so.
 */
export async function logBillingEvent(args: {
  userId: string;
  eventType: BillingEventType;
  kind?: "initial" | "renewal" | null;
  plan?: PlanId | null;
  invoiceId?: string | null;
  amount?: number | null;
  ccy?: number | null;
  status?: string | null;
  detail?: string | null;
}): Promise<void> {
  const describe = () =>
    `${args.eventType}${args.kind ? `/${args.kind}` : ""} user=${args.userId}` +
    `${args.invoiceId ? ` invoice=${args.invoiceId}` : ""}`;

  if (!supabase) {
    console.error(`[billing] billing_events not written (Supabase unconfigured): ${describe()}`);
    return;
  }
  try {
    const { error } = await supabase.from("billing_events").insert({
      user_id: args.userId,
      event_type: args.eventType,
      kind: args.kind ?? null,
      plan: args.plan ?? null,
      invoice_id: args.invoiceId ?? null,
      amount: args.amount ?? null,
      ccy: args.ccy ?? null,
      status: args.status ?? null,
      detail: args.detail ?? null,
    });
    if (error) {
      // Carries the event itself, so the console is a usable fallback ledger
      // when the table is missing — which is the case this exists for.
      console.error(`[billing] billing_events insert failed (${error.message}): ${describe()}`);
    }
  } catch (err) {
    console.error(
      `[billing] billing_events insert threw (${err instanceof Error ? err.message : String(err)}): ${describe()}`,
    );
  }
}

/** Set the user's entitlement in Clerk so the paywall unlocks immediately. */
export async function setClerkPlan(userId: string, plan: PlanId): Promise<void> {
  const cc = await clerkClient();
  const user = await cc.users.getUser(userId);
  const meta = (user.publicMetadata ?? {}) as Record<string, unknown>;
  await cc.users.updateUserMetadata(userId, {
    publicMetadata: { ...meta, plan },
  });
  // Plan counts on Dashboard, Users and Email show it on the next visit (G2-59).
  forgetUserScan();
}

/** The plan Clerk shows for this user — what the paywall lets them use. Throws when Clerk does. */
export async function getClerkPlan(userId: string): Promise<PlanId> {
  const cc = await clerkClient();
  const user = await cc.users.getUser(userId);
  return coercePlan((user.publicMetadata as Record<string, unknown> | undefined)?.plan);
}

/**
 * Take a paid plan back to free when its billing ends — but only if Clerk
 * still shows the plan that billing paid for. A plan an admin set by hand
 * (Users → plan) is left alone. Returns whether Clerk was changed.
 */
export async function downgradeIfOnPlan(userId: string, paidPlan: PlanId): Promise<boolean> {
  const cc = await clerkClient();
  const user = await cc.users.getUser(userId);
  const meta = (user.publicMetadata ?? {}) as Record<string, unknown>;
  if (coercePlan(meta.plan) !== paidPlan) return false;
  await cc.users.updateUserMetadata(userId, {
    publicMetadata: { ...meta, plan: DEFAULT_PLAN },
  });
  forgetUserScan();
  return true;
}

/**
 * Upsert a subscriptions row that names its billing_interval. The interval is
 * always written, so a real plan bought after a test cannot inherit the test's
 * daily period. Before migration 029 the column is not there: a monthly row is
 * written without it (monthly is all there is then), a daily one cannot be
 * written at all.
 */
async function upsertWithInterval(row: Record<string, unknown> & { billing_interval: BillingInterval }) {
  const first = await db().from("subscriptions").upsert(row, { onConflict: "user_id" }).select("user_id");
  if (!first.error || !isUnknownColumn(first.error)) return first;
  if (row.billing_interval !== "1m") {
    return {
      data: null,
      error: { message: "subscriptions.billing_interval is missing: migration 029 is not applied (Settings → Database schema)" },
    };
  }
  const withoutInterval: Record<string, unknown> = { ...row };
  delete withoutInterval.billing_interval;
  return db().from("subscriptions").upsert(withoutInterval, { onConflict: "user_id" }).select("user_id");
}

/** Record an invoice we just created, before the customer has paid. */
export async function upsertPendingSubscription(args: {
  userId: string;
  plan: PlanId;
  amount: number;
  ccy: number;
  invoiceId: string;
  /** '1d' only for the goo-studio test subscription. */
  interval?: BillingInterval;
}): Promise<void> {
  const now = new Date().toISOString();
  const { error } = await upsertWithInterval({
    user_id: args.userId,
    plan: args.plan,
    status: "pending",
    ccy: args.ccy,
    amount: args.amount,
    wallet_id: args.userId,
    last_invoice_id: args.invoiceId,
    auto_renew: true,
    billing_interval: args.interval ?? "1m",
    updated_at: now,
  });
  if (error) throw new Error(error.message);
}

/**
 * Mark a subscription active after a successful payment and unlock the plan in
 * Clerk. Extends the billing period by one month — a day for the goo-studio
 * test — from the later of now / the current period end (so an early renewal
 * doesn't lose paid time).
 *
 * Writes the ledger first and only unlocks Clerk once that write is confirmed
 * to have touched a row. The two must not drift: Clerk is what the paywall
 * reads, but `getDueSubscriptions()` renews from this table, so a plan open in
 * Clerk with no row here is a customer who pays once and then uses the paid
 * tier forever — the exact "charged once and never again" symptom.
 *
 * An `UPDATE ... WHERE user_id = X` that matches nothing is not an error as far
 * as Supabase is concerned: it returns `error === null`. So this upserts and
 * checks that a row actually came back. Upsert rather than update because by
 * the time we get here the money has already moved — healing a missing row
 * serves the customer better than refusing to record the payment. The row is
 * normally created at checkout, but the invoice is created *before* that write
 * (see api/billing/checkout), so a failure in between leaves a payable invoice
 * with no ledger row behind it.
 */
export async function activateSubscription(args: {
  userId: string;
  plan: PlanId;
  invoiceId: string;
  cardToken?: string | null;
  maskedPan?: string | null;
  /** Whether this charge is the first payment or a monthly renewal. */
  kind?: "initial" | "renewal";
  /** The period the charge paid for, from the invoice reference: '1d' only for the goo-studio test. */
  interval?: BillingInterval;
  /**
   * True only for a payment the customer made at checkout: buying a plan
   * again turns renewal back on. A renewal charge leaves auto_renew alone.
   */
  resumeRenewal?: boolean;
}): Promise<void> {
  const interval = args.interval ?? "1m";
  const existing = await getSubscription(args.userId);
  const base =
    existing?.current_period_end && new Date(existing.current_period_end) > new Date()
      ? new Date(existing.current_period_end)
      : new Date();
  const newPeriodEnd = periodEnd(base, interval).toISOString();
  const now = new Date().toISOString();
  const chargedAmount = args.plan === "free" ? 0 : periodAmountMinor(args.plan, interval);

  const row: Record<string, unknown> & { billing_interval: BillingInterval } = {
    user_id: args.userId,
    plan: args.plan,
    status: "active",
    // Required on insert (NOT NULL, no default). On conflict these simply
    // restate what was just charged for the period.
    ccy: BILLING_CCY,
    amount: chargedAmount,
    wallet_id: args.userId,
    last_invoice_id: args.invoiceId,
    current_period_end: newPeriodEnd,
    failed_charges: 0,
    billing_interval: interval,
    updated_at: now,
  };
  // Only overwrite the stored token when we actually have a fresh one.
  // `auto_renew` is absent unless the customer just bought the plan at
  // checkout: omitted columns keep their existing value on conflict, so a
  // renewal charge cannot silently re-enable a cancelled renewal.
  if (args.resumeRenewal) row.auto_renew = true;
  if (args.cardToken) row.card_token = args.cardToken;
  if (args.maskedPan) row.masked_pan = args.maskedPan;

  const { data, error } = await upsertWithInterval(row);

  const wrote = !error && (data?.length ?? 0) > 0;
  if (!wrote) {
    const detail = error
      ? error.message
      : "upsert reported no error but returned no row";
    // Loud on both channels: the event survives for the admin screen, the
    // console line survives even when billing_events itself is missing.
    console.error(
      `[billing] ledger write failed for ${args.userId} on invoice ${args.invoiceId}: ${detail}`,
    );
    await logBillingEvent({
      userId: args.userId,
      eventType: "ledger_error",
      kind: args.kind ?? "initial",
      plan: args.plan,
      invoiceId: args.invoiceId,
      amount: chargedAmount,
      ccy: BILLING_CCY,
      status: "error",
      detail,
    });
    // Deliberately before setClerkPlan: better a payment the webhook retries
    // than an entitlement no renewal sweep can ever see.
    throw new Error(`Could not record subscription for ${args.userId}: ${detail}`);
  }

  // Single chokepoint for "money received" — logged exactly once per charge
  // (webhook initial payments and cron renewals both funnel through here, and
  // duplicate webhooks are filtered out before this is called). Logged before
  // Clerk is written: the money and the row are already there, and the renewal
  // cron reads this entry to tell a failed Clerk write from a plan an admin
  // changed by hand (planChangedByHand).
  await logBillingEvent({
    userId: args.userId,
    eventType: "payment_success",
    kind: args.kind ?? "initial",
    plan: args.plan,
    invoiceId: args.invoiceId,
    amount: chargedAmount,
    ccy: BILLING_CCY,
    status: "success",
  });

  try {
    await setClerkPlan(args.userId, args.plan);
  } catch (err) {
    await logBillingEvent({
      userId: args.userId,
      eventType: "ledger_error",
      kind: args.kind ?? "initial",
      plan: args.plan,
      invoiceId: args.invoiceId,
      status: "error",
      detail: `${CLERK_WRITE_FAILED}: ${err instanceof Error ? err.message : String(err)}`,
    });
    throw err;
  }
}

export async function getSubscription(userId: string): Promise<SubscriptionRow | null> {
  const { data, error } = await db()
    .from("subscriptions")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as SubscriptionRow) ?? null;
}

/** Postgres / PostgREST: the column named in the query does not exist. */
function isUnknownColumn(error: { code?: string; message?: string }): boolean {
  return error.code === "42703" || error.code === "PGRST204";
}

/**
 * Leave out plans that run on a monobank subscription: the bank charges those
 * by itself, and the cron charging the saved card too would bill them twice.
 * Before migration 028 the column does not exist and neither do such plans,
 * so the query is retried without the filter.
 */
async function withoutBankSubscriptions(
  query: (excludeBank: boolean) => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>,
): Promise<SubscriptionRow[]> {
  const first = await query(true);
  if (!first.error) return (first.data as SubscriptionRow[]) ?? [];
  if (!isUnknownColumn(first.error)) throw new Error(first.error.message);
  const retry = await query(false);
  if (retry.error) throw new Error(retry.error.message);
  return (retry.data as SubscriptionRow[]) ?? [];
}

/**
 * Subscriptions whose paid period has ended — candidates for renewal. A
 * `past_due` row is one whose last charge failed: it is charged again on each
 * daily run until it succeeds or recordRenewalFailure gives up (G2-49).
 */
export async function getDueSubscriptions(now = new Date()): Promise<SubscriptionRow[]> {
  return withoutBankSubscriptions((excludeBank) => {
    const q = db()
      .from("subscriptions")
      .select("*")
      .in("status", ["active", "past_due"])
      .eq("auto_renew", true)
      .lte("current_period_end", now.toISOString())
      .not("card_token", "is", null);
    return excludeBank ? q.is("mono_subscription_id", null) : q;
  });
}

/**
 * Active subscriptions with no saved card.
 *
 * These are the dangerous ones: `getDueSubscriptions()` filters on a non-null
 * `card_token`, so a subscription that activated without one never comes up for
 * renewal. It stays `active` forever and the customer keeps a paid plan they
 * paid for exactly once. Nothing surfaces them on its own — hence this query.
 */
export async function getTokenlessSubscriptions(): Promise<SubscriptionRow[]> {
  // A plan on a monobank subscription has no card of ours by design.
  return withoutBankSubscriptions((excludeBank) => {
    const q = db()
      .from("subscriptions")
      .select("*")
      .eq("status", "active")
      .eq("auto_renew", true)
      .is("card_token", null);
    return excludeBank ? q.is("mono_subscription_id", null) : q;
  });
}

/**
 * Store a card token recovered after activation. Returns whether a row was
 * actually updated, for the same reason activateSubscription checks: Supabase
 * reports no error when an UPDATE matches nothing.
 */
export async function attachCardToken(
  userId: string,
  cardToken: string,
  maskedPan?: string | null,
): Promise<boolean> {
  const patch: Record<string, unknown> = {
    card_token: cardToken,
    updated_at: new Date().toISOString(),
  };
  if (maskedPan) patch.masked_pan = maskedPan;

  const { data, error } = await db()
    .from("subscriptions")
    .update(patch)
    .eq("user_id", userId)
    .select("user_id");
  if (error) throw new Error(error.message);
  return (data?.length ?? 0) > 0;
}

export interface BillingEventRow {
  event_type: string;
  kind: string | null;
  plan: string | null;
  amount: number | null;
  status: string | null;
  detail: string | null;
  created_at: string;
}

/**
 * When an event of this type last happened. Used to notice gaps: the renewal
 * cron writes a heartbeat, so the age of the last one says whether the schedule
 * is actually firing. Returns null if it never has — or if the log is missing,
 * which this deliberately does not distinguish, because both mean "no evidence
 * the cron ran" and both deserve the same alert.
 */
export async function getLastEventAt(eventType: BillingEventType): Promise<Date | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("billing_events")
    .select("created_at")
    .eq("event_type", eventType)
    .order("created_at", { ascending: false })
    .limit(1);
  if (error || !data?.length) return null;
  return new Date(data[0].created_at as string);
}

/** Billing events since a cut-off, newest first — powers the weekly summary. */
export async function getEventsSince(since: Date): Promise<BillingEventRow[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("billing_events")
    .select("event_type,kind,plan,amount,status,detail,created_at")
    .gte("created_at", since.toISOString())
    .order("created_at", { ascending: false })
    .limit(2_000);
  if (error) {
    console.error(`[billing] could not read billing_events for the summary: ${error.message}`);
    return [];
  }
  return (data as BillingEventRow[]) ?? [];
}

/** How many subscriptions are in each status right now. */
export async function countSubscriptionsByStatus(): Promise<Record<string, number>> {
  const { data, error } = await db().from("subscriptions").select("status");
  if (error) throw new Error(error.message);
  const counts: Record<string, number> = {};
  for (const row of (data ?? []) as { status: string }[]) {
    counts[row.status] = (counts[row.status] ?? 0) + 1;
  }
  return counts;
}

const MAX_FAILED_CHARGES = 3;

/**
 * Record a failed renewal charge. After too many consecutive failures we give
 * up, downgrade the user to free, and stop trying.
 *
 * One invoice counts once (G2-49). The cron sees a failed charge in its own
 * response and monobank then sends the same failure to the webhook; both call
 * this. The failed invoice is written to `last_invoice_id`, and the update only
 * goes through while the row is exactly as this call read it, so the second
 * caller — or one racing the first — reads again, finds the invoice already
 * there and reports `recorded: false`. A failure with no
 * invoice (the charge call itself threw) always counts.
 *
 * The downgrade only touches Clerk while it still shows the plan billing paid
 * for: a plan an admin set by hand stays.
 */
export async function recordRenewalFailure(
  userId: string,
  invoiceId?: string | null,
): Promise<{ recorded: boolean; downgraded: boolean }> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const sub = await getSubscription(userId);
    // Not running any more (given up, or never paid): nothing left to count.
    if (!sub || !isLiveSubscription(sub)) return { recorded: false, downgraded: false };
    // Already counted. An `active` row naming the invoice is a paid charge
    // that was reversed afterwards — that one does count.
    if (invoiceId && sub.last_invoice_id === invoiceId && sub.status === "past_due") {
      return { recorded: false, downgraded: false };
    }
    // An older failed invoice, no longer the one on the row, arriving again.
    if (invoiceId && attempt === 0 && (await hasBillingEvent("payment_failed", invoiceId))) {
      return { recorded: false, downgraded: false };
    }
    const failed = sub.failed_charges + 1;
    const giveUp = failed >= MAX_FAILED_CHARGES;

    const patch: Record<string, unknown> = {
      failed_charges: failed,
      status: giveUp ? "canceled" : "past_due",
      updated_at: new Date().toISOString(),
    };
    if (invoiceId) patch.last_invoice_id = invoiceId;
    let q = db()
      .from("subscriptions")
      .update(patch)
      .eq("user_id", userId)
      .eq("failed_charges", sub.failed_charges)
      .eq("status", sub.status);
    q = sub.last_invoice_id === null ? q.is("last_invoice_id", null) : q.eq("last_invoice_id", sub.last_invoice_id);
    const { data, error } = await q.select("user_id");
    if (error) throw new Error(error.message);
    if (!data?.length) continue; // changed under us — read again and decide

    const downgraded = giveUp ? await downgradeIfOnPlan(userId, coercePlan(sub.plan)) : false;
    return { recorded: true, downgraded };
  }
  throw new Error(`Could not record a failed charge for ${userId}: the row kept changing`);
}

/**
 * Stop renewing a plan whose Clerk plan no longer matches what billing pays
 * for — an admin changed it by hand in Users (G2-49). Charging would bill a
 * price the customer is not on and then put the old plan back, so the row is
 * closed instead and Clerk is left as the admin set it.
 */
export async function stopRenewalForManualPlan(userId: string): Promise<boolean> {
  const { data, error } = await db()
    .from("subscriptions")
    .update({ status: "canceled", auto_renew: false, updated_at: new Date().toISOString() })
    .eq("user_id", userId)
    .in("status", ["active", "past_due"])
    .select("user_id");
  if (error) throw new Error(error.message);
  return (data?.length ?? 0) > 0;
}

/**
 * Cancelled invoice plans are closed automatically only if their period ended
 * on or after this moment — the release of G2-49. Before it nothing closed
 * them, so an old one may be a plan an admin deliberately kept running by
 * hand; those are listed for a person to decide, not closed.
 */
export const LAPSE_AUTO_CLOSE_FROM = "2026-12-07T00:00:00Z";
/** Where expireLapsedInvoicePlans reads the threshold; scripts/billing-check moves it to test both sides. */
export const lapseConfig = { autoCloseFrom: LAPSE_AUTO_CLOSE_FROM };

/**
 * Plans on the invoice + saved-card road that were cancelled (auto_renew off)
 * and whose paid period is over: the row becomes `canceled` and Clerk goes back
 * to free, unless an admin set another plan by hand (G2-49). Bank-side
 * subscriptions are not touched — mono-subscriptions.ts ends those. Periods
 * that ended before LAPSE_AUTO_CLOSE_FROM are only reported in `heldBack`.
 */
export async function expireLapsedInvoicePlans(now = new Date()): Promise<{
  ended: Array<{ userId: string; plan: PlanId; downgraded: boolean }>;
  heldBack: { count: number; userIds: string[]; note: string };
}> {
  const rows = await withoutBankSubscriptions((excludeBank) => {
    const q = db()
      .from("subscriptions")
      .select("*")
      .in("status", ["active", "past_due"])
      .eq("auto_renew", false)
      .lt("current_period_end", now.toISOString());
    return excludeBank ? q.is("mono_subscription_id", null) : q;
  });

  const cutoff = lapseConfig.autoCloseFrom;
  // As dates, not text: Postgres writes "+00:00" where the constant has "Z".
  const cutoffMs = new Date(cutoff).getTime();
  const endedBeforeCutoff = (r: SubscriptionRow) =>
    !r.current_period_end || new Date(r.current_period_end).getTime() < cutoffMs;
  const held = rows.filter(endedBeforeCutoff).map((r) => r.user_id);
  const ended: Array<{ userId: string; plan: PlanId; downgraded: boolean }> = [];
  for (const row of rows) {
    if (endedBeforeCutoff(row)) continue;
    const { data, error } = await db()
      .from("subscriptions")
      .update({ status: "canceled", updated_at: now.toISOString() })
      .eq("user_id", row.user_id)
      .in("status", ["active", "past_due"])
      .eq("auto_renew", false)
      .lt("current_period_end", now.toISOString())
      .select("user_id");
    if (error) throw new Error(error.message);
    if (!data?.length) continue; // paid again or changed under us
    const plan = coercePlan(row.plan);
    let downgraded = false;
    let detail: string;
    try {
      downgraded = await downgradeIfOnPlan(row.user_id, plan);
      detail = downgraded
        ? "paid period ended after cancellation; plan set to free"
        : "paid period ended after cancellation; Clerk plan left as is (set by hand)";
    } catch (err) {
      detail = `paid period ended after cancellation; resetting Clerk to free failed: ${
        err instanceof Error ? err.message : String(err)
      } — set the plan by hand in goo-studio → Users`;
    }
    await logBillingEvent({
      userId: row.user_id,
      eventType: "canceled",
      plan,
      status: "ended",
      detail,
    });
    ended.push({ userId: row.user_id, plan, downgraded });
  }
  return {
    ended,
    heldBack: {
      count: held.length,
      userIds: held,
      note: held.length
        ? `period ended before ${cutoff}, still running: not closed automatically — a person decides (goo-studio → Users)`
        : "",
    },
  };
}

/** The start of the `ledger_error` detail activateSubscription writes when Clerk refused the plan. */
const CLERK_WRITE_FAILED = "paid and recorded, but setting the plan in Clerk failed";

/**
 * The plan in Clerk differs from the row's: did an admin change it by hand, or
 * did writing Clerk fail after a payment (G2-49)? By hand unless proven
 * otherwise — better not to charge than to charge for a plan the customer is
 * not on. A plan changed in the Clerk dashboard leaves no trace with us, and
 * the admin journal is written without waiting, so neither can prove a hand
 * change. Only one thing proves the other case: the last payment of the row's
 * plan has a `ledger_error` saying the Clerk write failed, and no admin plan
 * change is recorded after it. Throws when a log cannot be read.
 */
export async function planChangedByHand(sub: Pick<SubscriptionRow, "user_id" | "plan">): Promise<boolean> {
  const { data: paid, error: paidError } = await db()
    .from("billing_events")
    .select("created_at, invoice_id")
    .eq("user_id", sub.user_id)
    .eq("event_type", "payment_success")
    .eq("plan", sub.plan)
    .order("created_at", { ascending: false })
    .limit(1);
  if (paidError) throw new Error(paidError.message);
  const last = paid?.[0] as { created_at?: string; invoice_id?: string | null } | undefined;
  if (!last?.created_at || !last.invoice_id) return true;

  const { data: failures, error: failError } = await db()
    .from("billing_events")
    .select("detail")
    .eq("user_id", sub.user_id)
    .eq("event_type", "ledger_error")
    .eq("invoice_id", last.invoice_id);
  if (failError) throw new Error(failError.message);
  const clerkFailed = ((failures ?? []) as Array<{ detail: string | null }>).some((f) =>
    (f.detail ?? "").startsWith(CLERK_WRITE_FAILED),
  );
  if (!clerkFailed) return true;

  const { data: changes, error: auditError } = await db()
    .from("admin_audit_log")
    .select("created_at")
    .eq("action", "user.plan_changed")
    .eq("target_id", sub.user_id)
    .gte("created_at", last.created_at)
    .limit(1);
  if (auditError) throw new Error(auditError.message);
  return (changes?.length ?? 0) > 0;
}

/** Whether billing_events already holds this event for this invoice. False when the log cannot be read. */
export async function hasBillingEvent(eventType: BillingEventType, invoiceId: string): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase
    .from("billing_events")
    .select("id")
    .eq("event_type", eventType)
    .eq("invoice_id", invoiceId)
    .limit(1);
  if (error) {
    console.error(`[billing] could not read billing_events (${error.message}); treating ${invoiceId} as unseen`);
    return false;
  }
  return (data?.length ?? 0) > 0;
}

/**
 * Invoices opened at checkout since a cut-off, with whose they are. A checkout
 * by someone whose plan is already running does not touch their
 * subscriptions row (G2-49), so this log is where such an invoice is found.
 */
export async function getCheckoutInvoicesSince(since: Date): Promise<Array<{ userId: string; invoiceId: string }>> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("billing_events")
    .select("user_id, invoice_id, detail")
    .eq("event_type", "checkout_started")
    .not("invoice_id", "is", null)
    .gte("created_at", since.toISOString())
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) {
    console.error(`[billing] could not read checkouts from billing_events: ${error.message}`);
    return [];
  }
  // A bank subscription logs its checkout too, under its subscription id: that
  // is not an invoice, and mono-subscriptions.ts reconciles it.
  return ((data ?? []) as Array<{ user_id: string; invoice_id: string; detail: string | null }>)
    .filter((r) => r.detail !== "monobank subscription")
    .map((r) => ({ userId: r.user_id, invoiceId: r.invoice_id }));
}

/** Whether a plan is running on this row: paid, or paid and its last renewal failed. */
export function isLiveSubscription(sub: Pick<SubscriptionRow, "status"> | null | undefined): boolean {
  return sub?.status === "active" || sub?.status === "past_due";
}

/** Cancel auto-renewal (keeps access until the current period ends). */
export async function cancelAutoRenew(userId: string): Promise<void> {
  const { error } = await db()
    .from("subscriptions")
    .update({ auto_renew: false, updated_at: new Date().toISOString() })
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

/**
 * Parse the reference we encode into invoices: "<userId>|<plan>" for a real
 * plan, "<userId>|<plan>|1d" for the goo-studio test.
 */
export function parseReference(
  reference: string | undefined | null,
): { userId: string; plan: PlanId; interval: BillingInterval } | null {
  if (!reference) return null;
  const [userId, rawPlan, rawInterval, ...rest] = reference.split("|");
  if (rawPlan === undefined || rest.length > 0) return null;
  const plan = coercePlan(rawPlan);
  if (!userId || plan === "free") return null;
  return { userId, plan, interval: coerceInterval(rawInterval) };
}

export function buildReference(userId: string, plan: PlanId, interval: BillingInterval = "1m"): string {
  return interval === "1m" ? `${userId}|${plan}` : `${userId}|${plan}|${interval}`;
}
