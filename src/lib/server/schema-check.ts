import { readdirSync } from "node:fs";
import path from "node:path";
import { supabase } from "@/lib/supabase";
import { isMissingTable } from "@/lib/server/db-errors";
import { OPTIONAL_COLUMNS } from "@/lib/data/db";

/**
 * Which optional columns the live database actually has.
 *
 * This project deploys the app and runs its migrations as separate steps, and
 * several write paths are deliberately tolerant of a column that isn't there
 * yet: they drop the field and save the rest, so the row is never lost. The
 * cost of that tolerance is that a missing column is invisible — the app keeps
 * answering "saved" while quietly storing less than it was asked to.
 *
 * That is not hypothetical. It is exactly how a look's name came to survive on
 * the phone that typed it and nowhere else: `user_looks.look_name` was missing,
 * every rename was dropped on write, and the only trace was a console.warn on
 * the server. Moving the database to a new host re-opens the same hole, because
 * the migrations have to be re-run there and nothing checks that they were.
 *
 * So: ask the database directly, and let the answer be read from the admin
 * panel instead of from a psql session.
 */

/** PostgREST's code for "you selected a column I don't know about". */
const UNDEFINED_COLUMN = "42703";

export interface Check {
  table: string;
  column: string;
  /** The migration that adds it, so the fix is named alongside the problem. */
  migration: string;
  /** What silently stops working while it is missing. */
  breaks: string;
}

const OTHER_CHECKS: readonly Check[] = [
  {
    table: "settings",
    column: "value",
    migration: "024_settings.sql",
    breaks:
      "Nothing in Settings or Prompts can be saved: the stored OpenAI key, prompt edits, parser settings and homepage picks all fall back to defaults.",
  },
  {
    table: "user_looks",
    column: "look_name",
    migration: "009_user_looks_share.sql",
    breaks: "A look renamed on one device keeps its old name everywhere else.",
  },
  {
    table: "user_looks",
    column: "look_description",
    migration: "009_user_looks_share.sql",
    breaks: "A look's description never leaves the device it was written on.",
  },
  {
    table: "pending_looks",
    column: "name",
    migration: "017_pending_look_details.sql",
    breaks: "A look submitted for publication reaches the studio unnamed.",
  },
  {
    table: "pending_looks",
    column: "description",
    migration: "017_pending_look_details.sql",
    breaks: "A submitted look reaches the studio with no description.",
  },
  {
    table: "pending_looks",
    column: "season",
    migration: "017_pending_look_details.sql",
    breaks: "Published community looks all fall back to the default season.",
  },
  {
    table: "outfits",
    column: "seasons",
    migration: "030_outfit_seasons.sql",
    breaks:
      "An outfit keeps one season: a choice of several is stored as \"all seasons\", and Browse filters by the old single season.",
  },
  {
    table: "pending_looks",
    column: "seasons",
    migration: "030_outfit_seasons.sql",
    breaks: "A look submitted for several seasons reaches the studio as \"all seasons\".",
  },
  {
    table: "user_looks",
    column: "seasons",
    migration: "030_outfit_seasons.sql",
    breaks: "A saved look's seasons stay on the device they were chosen on.",
  },
  {
    table: "outfits",
    column: "gender",
    migration: "032_outfit_gender.sql",
    breaks: "An outfit's gender is always read from its pieces; one chosen in the studio, the builder or My looks is not kept.",
  },
  {
    table: "pending_looks",
    column: "gender",
    migration: "032_outfit_gender.sql",
    breaks: "A submitted look's gender is not kept; approval reads it from the pieces.",
  },
  {
    table: "user_looks",
    column: "gender",
    migration: "032_outfit_gender.sql",
    breaks: "A saved look's gender stays on the device it was chosen on.",
  },
  {
    table: "ai_outfit_runs",
    column: "log",
    migration: "031_ai_outfit_runs.sql",
    breaks: "Outfits → Pending → Generate with AI cannot start a run.",
  },
  {
    table: "pending_looks",
    column: "ai_meta",
    migration: "031_ai_outfit_runs.sql",
    breaks: "Looks made by the AI cannot be queued, and approval cannot tell them from a shopper's.",
  },
  {
    table: "pending_looks",
    column: "look_id",
    migration: "008_pending_looks_look_id.sql",
    breaks: "A submission cannot be matched back to the look it came from.",
  },
  {
    table: "retailer_domains",
    column: "domain",
    migration: "018_retailer_domains.sql",
    breaks: "Per-domain store names and official-store flags are not applied to imports.",
  },
  {
    table: "retailer_domains",
    column: "default_gender",
    migration: "022_retailer_default_gender.sql",
    breaks: "A store's \"unmarked pieces are for…\" setting cannot be saved, and imports ignore it.",
  },
  {
    table: "catalogue_check_runs",
    column: "cost_usd",
    migration: "025_catalogue_check.sql",
    breaks: "What the extension's AI choices cost is not recorded, and their monthly limit cannot be enforced.",
  },
  {
    table: "mono_subscriptions",
    column: "hook_hash",
    migration: "028_monobank_subscriptions.sql",
    breaks:
      "Checkout cannot open a monobank subscription and falls back to one-off invoices, which renew only if the bank saved the card.",
  },
  {
    table: "subscriptions",
    column: "billing_interval",
    migration: "029_subscription_billing_interval.sql",
    breaks: "The test subscription (Subscriptions → Test subscription) cannot start when the bank refuses a subscription.",
  },
  {
    table: "outfit_image_monthly_usage",
    column: "count",
    migration: "046_outfit_image_usage.sql",
    breaks: "Outfit images are not counted: paid plans make images without a monthly limit, and /plans cannot show how many are left.",
  },
  {
    table: "outfit_image_free_trial",
    column: "taken_at",
    migration: "048_free_first_outfit_image.sql",
    breaks: "Newcomers on Free get no free first outfit image: the onboarding ends with the upgrade prompt instead of a picture.",
  },
];

/**
 * Where each optional product column comes from. The list of columns itself is
 * OPTIONAL_COLUMNS — the same list the product writers drop from a save when
 * the database lacks one — so a column added there is checked here too, even
 * before it gets a line below.
 */
const PRODUCT_COLUMN_SOURCES: Record<string, Pick<Check, "migration" | "breaks">> = {
  subcategory: {
    migration: "010_product_subcategory.sql",
    breaks: "Subcategories are dropped on every save and import.",
  },
  color_images: {
    migration: "supabase-schema.sql",
    breaks: "Per-colour photos are not stored; every colour shows the main photo.",
  },
  variant_group_id: {
    migration: "supabase-schema.sql",
    breaks: "Colours of one item are not grouped into one card.",
  },
  color_hex: {
    migration: "supabase-schema.sql",
    breaks: "Colour swatches lose their exact shade.",
  },
  is_group_primary: {
    migration: "supabase-schema.sql",
    breaks: "A colour group cannot mark which variant its card shows.",
  },
  bg_color: {
    migration: "015_product_bg_color.sql",
    breaks: "Product cards cannot take the colour of the photo's backdrop.",
  },
  price_min_usd: {
    migration: "019_product_price_usd.sql",
    breaks: "Price filters and the stylist's budget compare store prices as if they were dollars.",
  },
  price_max_usd: {
    migration: "019_product_price_usd.sql",
    breaks: "Price filters and the stylist's budget compare store prices as if they were dollars.",
  },
  source_price: {
    migration: "019_product_source_price.sql",
    breaks: "The store's own price is not kept, so a converted price cannot be checked.",
  },
  source_currency: {
    migration: "019_product_source_price.sql",
    breaks: "The store's own currency is not kept, so a converted price cannot be checked.",
  },
  fx_rate: {
    migration: "019_product_source_price.sql",
    breaks: "The exchange rate behind a converted price is not kept.",
  },
  fx_date: {
    migration: "019_product_source_price.sql",
    breaks: "The date of the exchange rate behind a converted price is not kept.",
  },
  gtin: {
    migration: "020_product_codes.sql",
    breaks: "Barcodes are dropped, so the same item from two stores is not matched by code.",
  },
  mpn: {
    migration: "020_product_codes.sql",
    breaks: "Manufacturer part numbers are dropped, so the same item is not matched by code.",
  },
  sku: {
    migration: "020_product_codes.sql",
    breaks: "Store SKUs are dropped on every save and import.",
  },
  color_group_ids: {
    migration: "021_color_groups.sql",
    breaks: "Products get no base colour, so they never show up in the colour filter.",
  },
  crop_data: {
    migration: "023_product_crop_data.sql",
    breaks: "The crop set in the product editor is not saved; cards show the whole photo.",
  },
};

const CHECKS: readonly Check[] = [
  ...OTHER_CHECKS,
  ...OPTIONAL_COLUMNS.map((column) => ({
    table: "products",
    column,
    ...(PRODUCT_COLUMN_SOURCES[column] ?? {
      migration: "a migration in supabase/migrations",
      breaks: "Saves and imports drop this field.",
    }),
  })),
];

/**
 * Migrations in the order to run them: the root schema file first, then the
 * numbered files in file order, then anything unnamed (the generic fallback).
 */
function byRunOrder(a: string, b: string): number {
  const rank = (m: string) => (m === "supabase-schema.sql" ? 0 : /^\d/.test(m) ? 1 : 2);
  return rank(a) - rank(b) || a.localeCompare(b);
}

async function present(table: string, column: string): Promise<{ present: boolean; error?: string }> {
  const { error } = await supabase!.from(table).select(column).limit(1);
  if (!error) return { present: true };
  // Only "undefined column" and "undefined table" are answers about the schema.
  // Anything else — RLS, the network — is reported as-is rather than being read
  // as "the column is absent", which would send someone to re-run a migration
  // that was never the problem.
  if (error.code === UNDEFINED_COLUMN) return { present: false };
  // A whole table that isn't there yet reads as the same problem to the admin —
  // a migration to run — so it is reported the same way. By code only: a looser
  // "does not exist" match would swallow errors this check must show.
  if (isMissingTable(error)) return { present: false };
  return { present: false, error: error.message };
}

/** How the last deploy's migration run went, as scripts/migrate.mjs records it. */
export type MigrationRun = {
  at: string;
  applied: string[];
  failed: string | null;
  error: string | null;
};

/**
 * Migrations applied by the deploy (scripts/migrate.mjs, migration 026).
 *
 * `automatic` is false until 026 has been run by hand once; until then nothing
 * applies itself and 026 is the migration to run. After it, `pending` is every
 * file in supabase/migrations the database has not recorded — normally empty,
 * because the deploy applies them before the site starts; a file still listed
 * after a deploy failed, and `lastRun.error` says why.
 */
export type DeployMigrations = {
  automatic: boolean;
  pending: string[];
  lastRun: MigrationRun | null;
  /** The database could not be asked (not "026 missing"). */
  error?: string;
};

export type SchemaReport = {
  ok: boolean;
  checks: (Check & { present: boolean; error?: string })[];
  /** The migrations to run, de-duplicated and in file order. */
  missingMigrations: string[];
  deploy: DeployMigrations;
};

const RUNNER_MIGRATION = "026_migration_runner.sql";
const MIGRATION_FILE = /^[0-9]{3}_[a-z0-9_]+\.sql$/;

/** The numbered files this build carries, in the order the deploy applies them. */
function repoMigrations(): string[] {
  try {
    return readdirSync(path.join(process.cwd(), "supabase", "migrations"))
      .filter((f) => MIGRATION_FILE.test(f))
      .sort();
  } catch {
    return [];
  }
}

/** settings.migrations_last_run as scripts/migrate.mjs stores it; null when absent or unreadable. */
function parseLastRun(value: string | null | undefined): MigrationRun | null {
  try {
    const parsed = JSON.parse(value ?? "null");
    if (parsed && typeof parsed.at === "string") {
      return {
        at: parsed.at,
        applied: Array.isArray(parsed.applied) ? parsed.applied.map(String) : [],
        failed: typeof parsed.failed === "string" ? parsed.failed : null,
        error: typeof parsed.error === "string" ? parsed.error : null,
      };
    }
  } catch {
    /* an unreadable record is no record */
  }
  return null;
}

/** What the deploy has applied: `applied` null means schema_migrations is not there (026 not run). */
function deployFrom(applied: string[] | null, lastRun: string | null | undefined): DeployMigrations {
  if (applied === null) return { automatic: false, pending: [], lastRun: null };
  const done = new Set(applied);
  return { automatic: true, pending: repoMigrations().filter((f) => !done.has(f)), lastRun: parseLastRun(lastRun) };
}

/** The old way, two reads: used only while migration 039 has not run. */
async function readDeployMigrations(): Promise<DeployMigrations> {
  const { data, error } = await supabase!.from("schema_migrations").select("name").limit(10_000);
  if (error) {
    return isMissingTable(error)
      ? { automatic: false, pending: [], lastRun: null }
      : { automatic: false, pending: [], lastRun: null, error: error.message };
  }
  const { data: row } = await supabase!.from("settings").select("value").eq("key", "migrations_last_run").maybeSingle();
  return deployFrom(
    ((data ?? []) as { name: string }[]).map((r) => r.name),
    (row as { value?: string } | null)?.value,
  );
}

/**
 * Everything the check needs in one request: goo_schema_snapshot (migration
 * 039) reads the columns of the checked tables, the applied migrations and the
 * last deploy record from the catalogue (G2-59). Null when the function is not
 * there yet or did not answer — then the old probes run instead.
 */
async function readSnapshot(): Promise<{ columns: Set<string>; deploy: DeployMigrations } | null> {
  const tables = [...new Set(CHECKS.map((c) => c.table))];
  const { data, error } = await supabase!.rpc("goo_schema_snapshot", { check_tables: tables });
  if (error || !data || typeof data !== "object") return null;
  const snap = data as { columns?: unknown; applied?: unknown; last_run?: unknown };
  if (!Array.isArray(snap.columns)) return null;
  const columns = new Set<string>();
  for (const pair of snap.columns) {
    if (Array.isArray(pair) && pair.length === 2) columns.add(`${pair[0]}.${pair[1]}`);
  }
  const applied = Array.isArray(snap.applied) ? snap.applied.map(String) : null;
  return { columns, deploy: deployFrom(applied, typeof snap.last_run === "string" ? snap.last_run : null) };
}

/**
 * Asks the database about every optional column. One request through
 * goo_schema_snapshot (039); while that function is missing, one one-row probe
 * per column plus two reads, about forty requests, as before.
 */
export async function checkSchema(): Promise<SchemaReport> {
  const snap = await readSnapshot();
  const [results, deploy]: [SchemaReport["checks"], DeployMigrations] = snap
    ? [CHECKS.map((check) => ({ ...check, present: snap.columns.has(`${check.table}.${check.column}`) })), snap.deploy]
    : await Promise.all([
        Promise.all(CHECKS.map(async (check) => ({ ...check, ...(await present(check.table, check.column)) }))),
        readDeployMigrations(),
      ]);

  const missing = results.filter((r) => !r.present && !r.error);
  const failed = results.filter((r) => !!r.error);
  // Files the deploy has not applied are as much "to run" as a missing column:
  // 026 until it has been run by hand, then whatever a deploy failed on.
  const notDeployed = deploy.error ? [] : deploy.automatic ? deploy.pending : [RUNNER_MIGRATION];

  return {
    ok: missing.length === 0 && failed.length === 0 && notDeployed.length === 0 && !deploy.error,
    checks: results,
    // The migrations to run, de-duplicated and in file order — the actual
    // next action, rather than a list of columns to work back from.
    missingMigrations: [...new Set([...missing.map((m) => m.migration), ...notDeployed])].sort(byRunOrder),
    deploy,
  };
}

const CACHE_MS = 10 * 60_000;
let cache: { at: number; report: SchemaReport } | null = null;

/**
 * The same, remembered for ten minutes: the dashboard asks on every visit, and
 * a schema changes only when someone runs a migration. Settings asks fresh —
 * with migration 039 that is one request.
 */
export async function checkSchemaCached(fresh = false): Promise<SchemaReport> {
  if (!fresh && cache && Date.now() - cache.at < CACHE_MS) return cache.report;
  const report = await checkSchema();
  cache = { at: Date.now(), report };
  return report;
}
