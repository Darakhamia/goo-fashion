/**
 * The model and the monthly limit of the extension's AI choices.
 *
 * A whole-store run asks a model which categories to walk and which pieces to
 * open (`pick-categories.ts`, `pick-pieces.ts`). Every answer costs money, so
 * each call is priced here, added to the day's row in `catalogue_check_runs`,
 * and no call is made once the month's sum reaches the limit.
 *
 * The setting and the table were the AI check's, and are read where it left
 * them: the `catalogue_check` row of `settings` (model, monthlyBudgetUsd) and
 * `catalogue_check_runs` (migration 025). The AI check itself was removed
 * (G2-07); the setting is now edited on the Parser screen, tab "AI & images"
 * (G2-48, `/api/admin/parser/config`).
 */
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

/** Models a choice can be asked of, with OpenAI's price per million tokens. */
export const CHECK_MODELS = {
  "gpt-4o-mini": { label: "GPT-4o mini", input: 0.15, cached: 0.075, output: 0.6 },
  "gpt-4.1-nano": { label: "GPT-4.1 nano (cheapest)", input: 0.1, cached: 0.025, output: 0.4 },
  "gpt-4.1-mini": { label: "GPT-4.1 mini (most careful)", input: 0.4, cached: 0.1, output: 1.6 },
} as const;
export type CheckModel = keyof typeof CHECK_MODELS;
const DEFAULT_MODEL: CheckModel = "gpt-4o-mini";

function isCheckModel(v: unknown): v is CheckModel {
  return typeof v === "string" && v in CHECK_MODELS;
}

export interface Usage {
  input: number;
  cached: number;
  output: number;
  costUsd: number;
}

export const NO_USAGE: Usage = { input: 0, cached: 0, output: 0, costUsd: 0 };

export function addUsage(a: Usage, b: Usage): Usage {
  return { input: a.input + b.input, cached: a.cached + b.cached, output: a.output + b.output, costUsd: a.costUsd + b.costUsd };
}

// ── Setting ──────────────────────────────────────────────────────────────────

const SETTINGS_KEY = "catalogue_check";
const DEFAULT_BUDGET_USD = 5;
export const MAX_BUDGET_USD = 100;

export interface AiBudget {
  model: CheckModel;
  /** Ceiling on what the extension's choices may spend in a calendar month. */
  monthlyBudgetUsd: number;
}

const DEFAULT_BUDGET: AiBudget = { model: DEFAULT_MODEL, monthlyBudgetUsd: DEFAULT_BUDGET_USD };

export async function getAiBudget(): Promise<AiBudget> {
  if (!supabase) return DEFAULT_BUDGET;
  try {
    const { data } = await supabase.from("settings").select("value").eq("key", SETTINGS_KEY).maybeSingle();
    const value = (data as { value: string } | null)?.value;
    const raw = value ? (JSON.parse(value) as Partial<AiBudget>) : null;
    const budget = Number(raw?.monthlyBudgetUsd);
    return {
      model: isCheckModel(raw?.model) ? raw.model : DEFAULT_MODEL,
      monthlyBudgetUsd: Number.isFinite(budget) && budget >= 0 ? Math.min(budget, MAX_BUDGET_USD) : DEFAULT_BUDGET_USD,
    };
  } catch {
    return DEFAULT_BUDGET;
  }
}

/**
 * Store the model and the limit. The row may still hold the removed AI check's
 * other fields (mode, notes); they are kept as they were, so nothing else in
 * the row changes. Returns what is now in force.
 */
export async function saveAiBudget(input: { model?: unknown; monthlyBudgetUsd?: unknown }): Promise<{ budget: AiBudget; error: string | null }> {
  const current = await getAiBudget();
  if (!isSupabaseConfigured || !supabase) return { budget: current, error: "Database not configured" };
  const budgetIn = Number(input.monthlyBudgetUsd);
  const next: AiBudget = {
    model: isCheckModel(input.model) ? input.model : current.model,
    monthlyBudgetUsd:
      input.monthlyBudgetUsd !== undefined && input.monthlyBudgetUsd !== "" && Number.isFinite(budgetIn) && budgetIn >= 0
        ? Math.round(Math.min(budgetIn, MAX_BUDGET_USD) * 100) / 100
        : current.monthlyBudgetUsd,
  };
  let rest: Record<string, unknown> = {};
  const { data } = await supabase.from("settings").select("value").eq("key", SETTINGS_KEY).maybeSingle();
  try {
    const value = (data as { value: string } | null)?.value;
    const parsed: unknown = value ? JSON.parse(value) : null;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) rest = parsed as Record<string, unknown>;
  } catch { /* an unreadable row is replaced */ }
  const { error } = await supabase
    .from("settings")
    .upsert({ key: SETTINGS_KEY, value: JSON.stringify({ ...rest, ...next }), updated_at: new Date().toISOString() }, { onConflict: "key" });
  return { budget: error ? current : next, error: error?.message ?? null };
}

// ── Spend ────────────────────────────────────────────────────────────────────

/**
 * Rows that count against the limit. `collect` is the extension's asking; the
 * other two are what the removed AI check wrote, counted so the month it was
 * removed in does not get a second budget.
 */
const CAPPED: ReadonlySet<string> = new Set(["auto", "collect", "extension"]);

function monthStart(): string {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

/**
 * The monthly limit and what has been spent of it (calendar month, UTC). The
 * extension's run asks before every choice; past the limit it goes on without
 * AI and says why. Throws when the database is not configured; an unreadable
 * table counts as nothing spent.
 */
export async function capSpent(): Promise<{ spent: number; cap: number }> {
  if (!isSupabaseConfigured || !supabase) throw new Error("Database not configured.");
  const [{ monthlyBudgetUsd }, { data, error }] = await Promise.all([
    getAiBudget(),
    supabase.from("catalogue_check_runs").select("trigger, cost_usd").gte("started_at", monthStart()),
  ]);
  let spent = 0;
  if (!error) {
    for (const r of (data ?? []) as { trigger: string; cost_usd: number | string }[]) {
      if (CAPPED.has(r.trigger)) spent += Number(r.cost_usd) || 0;
    }
  }
  return { spent, cap: monthlyBudgetUsd };
}

/** One row a day, however many plans the extension sends. */
function collectRunId(): string {
  return `collect-${new Date().toISOString().slice(0, 10)}`;
}

/**
 * Record what the extension's choices cost, in the day's `collect` row.
 * `judged` is how many categories and pieces the model looked at.
 */
export async function recordCollectSpend(model: string, judged: number, usage: Usage): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const runId = collectRunId();
  const { data } = await supabase.from("catalogue_check_runs").select("*").eq("id", runId).maybeSingle();
  const row = data as Record<string, number | string> | null;
  const now = new Date().toISOString();
  const sums = {
    products: Number(row?.products ?? 0) + judged,
    input_tokens: Number(row?.input_tokens ?? 0) + usage.input,
    cached_tokens: Number(row?.cached_tokens ?? 0) + usage.cached,
    output_tokens: Number(row?.output_tokens ?? 0) + usage.output,
    cost_usd: Number(row?.cost_usd ?? 0) + usage.costUsd,
    updated_at: now,
  };
  const { error } = row
    ? await supabase.from("catalogue_check_runs").update(sums).eq("id", runId)
    : await supabase
        .from("catalogue_check_runs")
        .insert({ id: runId, trigger: "collect", model, admin_id: null, started_at: now, applied: 0, suggested: 0, failed: 0, ...sums });
  if (error) console.error(`[parser/ai-budget] could not record run ${runId}: ${error.message}`);
}
