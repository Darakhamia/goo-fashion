import type { ServiceCheck, ServiceKey } from "@/lib/server/system-health";
import { CRON_FIX, PRICE_SYNC_FIX } from "@/lib/billing-cron";
import type { DeployLag } from "@/lib/server/build-info";

/*
 * "Needs attention" on the dashboard: what is broken
 * or waits for a person, each with its number and the section to fix it in.
 *
 * Built from what the dashboard has already read — the service probes, the
 * schema check, the subscriptions, a few counts — so the list costs no request
 * of its own. Items carry a key, numbers and dates; the page words them in the
 * admin's language. Errors first, then warnings. An empty list is "All good".
 *
 * A service that does not work — a rejected key, no answer — is the first row
 * (G2-02): in December 2026 mail was down and the dashboard only showed a red
 * chip in the service row, below an overdue test subscription.
 *
 * Not here yet, on purpose: open Audit issues. The scan reads the whole
 * catalogue, too slow for every visit.
 */

export type AttentionKey =
  | "service"
  | "deploy"
  | "cron"
  | "migrations"
  | "overdue"
  | "noCard"
  | "failedCharges"
  | "embeddings"
  | "notEnglish"
  | "pendingLooks"
  | "priceSync"
  | "priceReview"
  | "rateLimits";

export type AttentionItem = {
  key: AttentionKey;
  tone: "err" | "warn";
  count?: number;
  /**
   * For "service": which one is down and how (the probe's code: rejected, no_key, timeout, error).
   * For "deploy": the state from lib/deploy-lag (stale, unknown_commit, not_master, no_commit).
   */
  service?: Exclude<ServiceKey, "cron">;
  code?: string;
  /** When the cron (or the price check) last ran, for a stale heartbeat; for "deploy", when master moved on. */
  at?: string;
  /** For "deploy": the short commit the site is built from. */
  commit?: string;
  /** Where it is fixed. */
  href: string;
  /** For whoever fixes it, under "How to fix": migration files, a cron line. Code, not prose. */
  fix?: string[];
};

export type AttentionInput = {
  services: ServiceCheck[];
  /** null: the schema could not be read (the database is down — the service row says so). */
  missingMigrations: string[] | null;
  /** null while payments are off: nothing is billed, nothing can be overdue. */
  billing: { overdue: number; activeWithoutCard: number; failedCharges: number } | null;
  /** Products without a search embedding; null when the column is missing (a migration covers it). */
  withoutEmbedding: number | null;
  pendingLooks: number | null;
  /** Products with a Russian or Ukrainian name, description or material (G2-04); null when the count failed. */
  notEnglish: number | null;
  /**
   * The daily price check (G2-74): when it last ran ("" never), and how many
   * products hold a store price changed by more than half. null: migration
   * 045 is not there yet (the migrations item says so).
   */
  priceSync: { lastRun: string; review: number | null } | null;
  /** Upstash keys are missing: no rate limit counts anything (G2-50). */
  rateLimitsOff: boolean;
  /** The site against master on GitHub (G2-75); null when it was not asked. */
  deploy: DeployLag | null;
};

/** Where a stuck deploy is looked at and restarted. */
export const DEPLOY_FIX = [
  "Coolify → the app → Deployments: the last one failed or hangs — open its log",
  "Redeploy; /api/health shows the commit the site runs",
];

/** The site does not report its commit: Coolify normally sets SOURCE_COMMIT in the container. */
export const DEPLOY_NO_COMMIT_FIX = [
  "Coolify → the app → Environment Variables: SOURCE_COMMIT must not be set to empty by hand",
  "/api/health → \"commit\" shows what the site reads",
];

/** The price check runs hourly; a day without a run means the task is not set up or fails. */
const PRICE_SYNC_STALE_MS = 26 * 3_600_000;

/** What turns the rate limits on, for "How to fix". */
export const RATE_LIMITS_FIX = [
  "Coolify → the app → Environment Variables: UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN",
  "A free database at upstash.com → Redis → REST API gives both. Save them, then redeploy",
];

/** Where an admin looks first when the service is down. */
const SERVICE_HREF: Record<Exclude<ServiceKey, "cron">, string> = {
  supabase: "/goo-studio/settings#schema",
  clerk: "/goo-studio/users",
  openai: "/goo-studio/settings",
  replicate: "/goo-studio/settings",
  resend: "/goo-studio/email",
  monobank: "/goo-studio/subscriptions",
};

/** The environment variable that holds the service's key. */
export const SERVICE_ENV: Record<Exclude<ServiceKey, "cron">, string> = {
  supabase: "SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY",
  clerk: "CLERK_SECRET_KEY",
  openai: "OPENAI_API_KEY (or the key saved in Settings)",
  replicate: "REPLICATE_API_TOKEN",
  resend: "RESEND_API_KEY",
  monobank: "MONOBANK_TOKEN",
};

function serviceFix(s: ServiceCheck): string[] | undefined {
  if (s.key === "cron") return undefined;
  if (s.code === "rejected" || s.code === "no_key") {
    return [`Coolify → the app → Environment Variables: ${SERVICE_ENV[s.key]}`, "Save a working key, then redeploy"];
  }
  return s.message ? [s.message] : undefined;
}

export function buildAttention(input: AttentionInput): AttentionItem[] {
  const items: AttentionItem[] = [];

  for (const s of input.services) {
    if (s.key === "cron" || s.state !== "err") continue;
    items.push({
      key: "service",
      tone: "err",
      service: s.key,
      code: s.code,
      href: SERVICE_HREF[s.key],
      fix: serviceFix(s),
    });
  }

  // The site is built from an old commit: merges do not reach visitors (G2-75).
  // A GitHub hiccup ("error") says nothing about the site and is left out.
  const deploy = input.deploy;
  if (deploy && deploy.state !== "current" && deploy.state !== "error") {
    items.push({
      key: "deploy",
      tone: deploy.state === "no_commit" ? "warn" : "err",
      code: deploy.state,
      ...(deploy.commit ? { commit: deploy.commit.slice(0, 7) } : {}),
      ...(deploy.behindBy ? { count: deploy.behindBy } : {}),
      ...(deploy.since ? { at: deploy.since } : {}),
      href: "/goo-studio/settings#schema",
      fix: deploy.state === "no_commit" ? DEPLOY_NO_COMMIT_FIX : DEPLOY_FIX,
    });
  }

  const cron = input.services.find((s) => s.key === "cron");
  if (cron && cron.state === "err") {
    items.push({
      key: "cron",
      tone: "err",
      at: cron.at,
      href: "/goo-studio/subscriptions",
      fix: CRON_FIX,
    });
  }

  if (input.missingMigrations && input.missingMigrations.length > 0) {
    items.push({
      key: "migrations",
      tone: "err",
      count: input.missingMigrations.length,
      href: "/goo-studio/settings#schema",
      fix: input.missingMigrations.map((m) => `supabase/migrations/${m}`),
    });
  }

  if (input.rateLimitsOff) {
    items.push({ key: "rateLimits", tone: "warn", href: "/goo-studio/settings", fix: RATE_LIMITS_FIX });
  }

  if (input.billing) {
    const { overdue, activeWithoutCard, failedCharges } = input.billing;
    if (overdue > 0) items.push({ key: "overdue", tone: "warn", count: overdue, href: "/goo-studio/subscriptions" });
    if (activeWithoutCard > 0) items.push({ key: "noCard", tone: "warn", count: activeWithoutCard, href: "/goo-studio/subscriptions" });
    if (failedCharges > 0) items.push({ key: "failedCharges", tone: "warn", count: failedCharges, href: "/goo-studio/subscriptions" });
  }

  if (input.withoutEmbedding) {
    items.push({ key: "embeddings", tone: "warn", count: input.withoutEmbedding, href: "/goo-studio/settings#embeddings" });
  }
  if (input.notEnglish) {
    items.push({ key: "notEnglish", tone: "warn", count: input.notEnglish, href: "/goo-studio/products?missing=english" });
  }
  if (input.priceSync) {
    const { lastRun, review } = input.priceSync;
    const ran = lastRun ? Date.parse(lastRun) : NaN;
    if (!Number.isFinite(ran) || Date.now() - ran > PRICE_SYNC_STALE_MS) {
      items.push({
        key: "priceSync",
        tone: "warn",
        ...(lastRun ? { at: lastRun } : {}),
        href: "/goo-studio/products",
        fix: PRICE_SYNC_FIX,
      });
    }
    if (review) {
      items.push({ key: "priceReview", tone: "warn", count: review, href: "/goo-studio/products?missing=price" });
    }
  }
  if (input.pendingLooks) {
    items.push({ key: "pendingLooks", tone: "warn", count: input.pendingLooks, href: "/goo-studio/outfits" });
  }

  return items.sort((a, b) => (a.tone === b.tone ? 0 : a.tone === "err" ? -1 : 1));
}
