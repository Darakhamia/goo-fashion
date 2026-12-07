/**
 * How to start the renewal cron: the Coolify Scheduled Task
 * from docs/wiki/billing.md. Shown under "How to fix" on the dashboard
 * (lib/server/attention) and on Subscriptions, so both say the same thing.
 * Plain data in a neutral module, so the browser page can import it too.
 */
export const CRON_FIX = [
  "Coolify → the app → Scheduled Tasks: billing-renew, 0 9 * * *",
  'curl -fsS --max-time 300 -H "Authorization: Bearer $CRON_SECRET" "http://127.0.0.1:${PORT:-3000}/api/billing/cron/renew"',
  "CRON_SECRET set in the app's environment (docs/wiki/billing.md)",
];

/**
 * How to start the daily price check (G2-74, docs/wiki/price-sync.md): the
 * same kind of Coolify Scheduled Task, hourly. Shown under "How to fix" when
 * the check has not run for a day.
 */
/** The settings row holding the price check's last summary. */
export const PRICE_SYNC_KEY = "price_sync_last_run";

export const PRICE_SYNC_FIX = [
  "Coolify → the app → Scheduled Tasks: price-sync, 17 * * * *",
  'curl -fsS --max-time 330 -H "Authorization: Bearer $CRON_SECRET" "http://127.0.0.1:${PORT:-3000}/api/products/cron/prices"',
];
