import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { stopBankSubscriptions } from "@/lib/server/mono-subscriptions";
import { cancelAutoRenew, getSubscription, logBillingEvent } from "@/lib/server/subscriptions";

/**
 * Cancel auto-renewal. The user keeps their plan until the current period ends
 * (require-plan.ts reads Clerk metadata, which we leave intact).
 *
 * A plan on a monobank subscription is cancelled at the bank first — the bank
 * charges it, not us — and only counts as cancelled once the bank agrees. The
 * plan then returns to free when the paid period ends (the hourly sync). On the
 * invoice + saved-card road the cron won't charge again because auto_renew is
 * now false, and the plan returns to free the same way once the period is over
 * (expireLapsedInvoicePlans, G2-49).
 */
export async function POST() {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Sign in." }, { status: 401 });
  }

  try {
    const sub = await getSubscription(userId);
    if (!sub) {
      return NextResponse.json({ error: "No active subscription." }, { status: 404 });
    }
    const bankStopped = await stopBankSubscriptions(userId);
    await cancelAutoRenew(userId);
    await logBillingEvent({
      userId,
      eventType: "canceled",
      plan: sub.plan,
      detail: bankStopped > 0 ? "monobank subscription cancelled by user" : "auto-renew disabled by user",
    });
    return NextResponse.json({ ok: true, currentPeriodEnd: sub.current_period_end });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Cancel failed.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
