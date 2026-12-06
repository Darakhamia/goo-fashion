import { clerkClient } from "@clerk/nextjs/server";
import { supabase } from "@/lib/supabase";
import { SITE_URL } from "@/lib/seo";
import { SERVICE_ENV } from "@/lib/server/attention";
import { sendAdminAlert, type AlertChannel } from "@/lib/server/billing-alerts";
import { PROBE_TIMEOUT_MS, probeServices, type ServiceCheck, type ServiceKey } from "@/lib/server/system-health";
import { withTimeout } from "@/lib/server/with-timeout";

/*
 * A letter to the admins when a service stops working (G2-02): a rejected key,
 * no key, no answer. The dashboard shows the same as the first row of "Needs
 * attention"; this is for when nobody has the dashboard open.
 *
 * - Runs inside the two scheduled calls production already has: the hourly
 *   /api/billing/cron/sync and the daily /api/billing/cron/renew. No task of
 *   its own in Coolify.
 * - A service is reported after it failed twice, RECHECK_MS apart, so one slow
 *   answer is not a letter.
 * - One letter a day per service: when each was last reported is kept in the
 *   settings table (key SETTINGS_KEY) and, for when the database itself is the
 *   one that is down, in this process's memory.
 * - Mail that is down cannot report itself: Resend is left out of the letter
 *   and stays on the dashboard. A letter that could not be sent is not marked
 *   as sent, so the next run tries again.
 *
 * Never throws: it must not fail the billing sweep it rides on.
 */

const SETTINGS_KEY = "health_alerts";
const DAY_MS = 24 * 60 * 60 * 1000;
const RECHECK_MS = 5_000;

const CHANNEL: AlertChannel = {
  label: "Service alert",
  tag: "GOO health",
  footer: "Automated message from goo-fashion.com. Details on the dashboard: /goo-studio.",
};

const NAME: Record<ServiceKey, string> = {
  supabase: "Supabase",
  clerk: "Clerk",
  openai: "OpenAI",
  replicate: "Replicate",
  resend: "Resend",
  monobank: "Monobank",
  cron: "Renewal cron",
};

const BREAKS: Record<ServiceKey, string> = {
  supabase: "The database is out of reach: the site cannot show products or save anything.",
  clerk: "Sign-in and the user list do not work.",
  openai: "The stylist, search and the AI tools do not work.",
  replicate: "Look images are not generated.",
  resend: "No email goes out.",
  monobank: "Payments and renewals do not go through.",
  cron: "Subscriptions are not renewed, and overdue plans stay on.",
};

type Sent = Partial<Record<ServiceKey, string>>;

/** When each service was last reported, for when the settings table cannot be read or written. */
const memory: Sent = {};

function describe(s: ServiceCheck): string {
  switch (s.code) {
    case "rejected":
      return "the key is rejected";
    case "no_key":
      return "no key is set";
    case "timeout":
      return `no answer in ${PROBE_TIMEOUT_MS / 1000} s`;
    case "stale":
      return `last ran ${s.at ?? "long ago"}`;
    case "never_ran":
      return "never ran";
    case "no_secret":
      return "CRON_SECRET is not set";
    default:
      return s.message ? `error: ${s.message}` : "error";
  }
}

function fixLine(s: ServiceCheck): string | null {
  if (s.key === "cron") return "Fix: Coolify → Scheduled Tasks → billing-renew (docs/wiki/billing.md).";
  if (s.code === "rejected" || s.code === "no_key") {
    return `Fix: Coolify → Environment Variables → ${SERVICE_ENV[s.key]}, then redeploy.`;
  }
  return null;
}

/** Which of the failing services get a letter now: mail cannot, and nobody twice in a day. */
export function dueForAlert(failing: ServiceCheck[], sent: Sent, now: number): ServiceCheck[] {
  return failing.filter((s) => {
    if (s.key === "resend") return false;
    const last = sent[s.key];
    return !last || now - new Date(last).getTime() >= DAY_MS;
  });
}

async function clerkCheck(): Promise<ServiceCheck> {
  const timeout: ServiceCheck = { key: "clerk", state: "err", code: "timeout" };
  const work = (async (): Promise<ServiceCheck> => {
    try {
      const cc = await clerkClient();
      await cc.users.getCount();
      return { key: "clerk", state: "ok", code: "answered" };
    } catch (e) {
      const status = (e as { status?: number }).status;
      if (status === 401 || status === 403) return { key: "clerk", state: "err", code: "rejected" };
      return { key: "clerk", state: "err", code: "error", message: e instanceof Error ? e.message : String(e) };
    }
  })();
  return withTimeout(work, timeout, "health clerk", PROBE_TIMEOUT_MS);
}

/** The state row, and with it whether the database answers. A missing table is not a database that is down. */
async function readSent(): Promise<{ sent: Sent; check: ServiceCheck }> {
  if (!supabase) return { sent: memory, check: { key: "supabase", state: "err", code: "no_key" } };
  type Read = { data: { value: string } | null; error: { code?: string; message: string } | null };
  const timeout: Read = { data: null, error: { code: "timeout", message: "timeout" } };
  const { data, error } = await withTimeout<Read>(
    Promise.resolve(supabase.from("settings").select("value").eq("key", SETTINGS_KEY).maybeSingle()),
    timeout,
    "health supabase",
    PROBE_TIMEOUT_MS,
  );
  if (error) {
    const tableMissing = error.code === "42P01" || error.code === "PGRST205";
    if (tableMissing) return { sent: memory, check: { key: "supabase", state: "ok", code: "answered" } };
    return {
      sent: memory,
      check:
        error.code === "timeout"
          ? { key: "supabase", state: "err", code: "timeout" }
          : { key: "supabase", state: "err", code: "error", message: error.message },
    };
  }
  let stored: Sent = {};
  try {
    stored = JSON.parse(data?.value ?? "{}") as Sent;
  } catch {
    // A row nobody can read is an empty one.
  }
  return { sent: { ...stored, ...memory }, check: { key: "supabase", state: "ok", code: "answered" } };
}

async function writeSent(sent: Sent): Promise<void> {
  Object.assign(memory, sent);
  if (!supabase) return;
  try {
    await withTimeout(
      Promise.resolve(
        supabase
          .from("settings")
          .upsert({ key: SETTINGS_KEY, value: JSON.stringify(sent), updated_at: new Date().toISOString() }, { onConflict: "key" }),
      ),
      null,
      "health state",
      PROBE_TIMEOUT_MS,
    );
  } catch {
    // Memory has it for this process.
  }
}

async function checkAll(skip: ServiceKey[]): Promise<{ failing: ServiceCheck[]; sent: Sent }> {
  const [probes, clerk, db] = await Promise.all([probeServices(true), clerkCheck(), readSent()]);
  const failing = [db.check, clerk, ...probes].filter((s) => s.state === "err" && !skip.includes(s.key));
  return { failing, sent: db.sent };
}

export type HealthAlertResult = { failing: ServiceKey[]; alerted: ServiceKey[] };

/**
 * Check every service and email the admins about the ones that are down.
 * `skip`: services the caller reports by itself (the renewal cron alerts on its
 * own gap).
 */
export async function runHealthAlerts(opts: { skip?: ServiceKey[] } = {}): Promise<HealthAlertResult> {
  const skip = opts.skip ?? [];
  try {
    const first = await checkAll(skip);
    if (first.failing.length === 0) return { failing: [], alerted: [] };

    await new Promise((r) => setTimeout(r, RECHECK_MS));
    const second = await checkAll(skip);
    const failedTwice = second.failing.filter((s) => first.failing.some((f) => f.key === s.key));
    const failing = failedTwice.map((s) => s.key);

    const now = Date.now();
    const due = dueForAlert(failedTwice, second.sent, now);
    if (due.length === 0) return { failing, alerted: [] };

    const names = due.map((s) => NAME[s.key]).join(", ");
    const subject =
      due.length === 1 ? `${NAME[due[0].key]} is not working: ${describe(due[0])}` : `${due.length} services are not working: ${names}`;
    const lines = due.flatMap((s) => {
      const fix = fixLine(s);
      return [`${NAME[s.key]} — ${describe(s)}. ${BREAKS[s.key]}`, ...(fix ? [fix] : [])];
    });
    lines.push(`Dashboard: ${SITE_URL}/goo-studio`, "This letter comes once a day per service while it stays down.");

    const ok = await sendAdminAlert(subject, lines, CHANNEL);
    if (!ok) return { failing, alerted: [] };

    const at = new Date(now).toISOString();
    const sent: Sent = { ...second.sent };
    for (const s of due) sent[s.key] = at;
    await writeSent(sent);
    return { failing, alerted: due.map((s) => s.key) };
  } catch (e) {
    console.error(`[health-alert] check failed: ${e instanceof Error ? e.message : String(e)}`);
    return { failing: [], alerted: [] };
  }
}
