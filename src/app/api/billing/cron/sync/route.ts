import { NextResponse } from "next/server";
import { isMonobankConfigured } from "@/lib/server/monobank";
import { syncAllBankSubscriptions } from "@/lib/server/mono-subscriptions";
import { reconcilePendingInvoices } from "@/lib/server/invoice-payments";
import { expireLapsedInvoicePlans } from "@/lib/server/subscriptions";
import { runHealthAlerts } from "@/lib/server/health-alerts";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Hourly reconciliation with monobank (BILLING.md → "Renewal cron on Coolify").
 *
 * monobank's notifications get lost, so every live bank subscription is synced
 * here: unseen charges recorded, cancellations picked up, unpaid payment pages
 * older than two days invalidated, and plans whose cancelled subscription has
 * run out returned to free. Invoices still pending after a lost webhook are
 * checked too, and cancelled plans on the invoice + saved-card road whose
 * period is over end the same way (G2-49). Charges nothing itself, so running it often is safe — unlike
 * /api/billing/cron/renew, which charges saved cards and must stay daily.
 *
 * Every call also checks the services and emails the admins about a broken
 * one (lib/server/health-alerts), whether or not payments are on.
 *
 * Auth: `Authorization: Bearer $CRON_SECRET`, same as the renewal cron.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  // The hourly call is also the hourly look at the services (G2-02): a broken
  // one is emailed to the admins. Before the monobank check, so it runs while
  // payments are switched off too.
  const health = await runHealthAlerts();
  if (!isMonobankConfigured) {
    return NextResponse.json({ error: "MONOBANK_TOKEN not configured.", health }, { status: 503 });
  }

  const bank = await syncAllBankSubscriptions();
  const invoices = await reconcilePendingInvoices();
  let lapsedInvoicePlans: Awaited<ReturnType<typeof expireLapsedInvoicePlans>> | { error: string };
  try {
    lapsedInvoicePlans = await expireLapsedInvoicePlans();
  } catch (err) {
    lapsedInvoicePlans = { error: err instanceof Error ? err.message : "ending cancelled plans failed" };
  }
  return NextResponse.json({
    ok: bank.errors.length === 0 && !("error" in lapsedInvoicePlans),
    subscriptions: {
      synced: bank.synced.length,
      granted: bank.synced.reduce((sum, o) => sum + o.granted, 0),
      errors: bank.errors,
      lapsed: bank.lapsed,
    },
    invoices,
    lapsedInvoicePlans,
    health,
  });
}
