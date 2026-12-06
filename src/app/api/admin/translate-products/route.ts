/**
 * Products already in the catalogue with Russian or Ukrainian texts, found and
 * translated to English (G2-04).
 *
 * New products are translated as they are added (`toEnglish` in the importer
 * and the editor's routes). This is the other half: the ones that came in
 * before. Run from Products → the "⋯" menu → Translate to English, by a person:
 * it spends OpenAI money and rewrites what shoppers read.
 *
 *   GET  /api/admin/translate-products                      → dry run
 *   POST /api/admin/translate-products {ids?}               → dry run over those ids
 *   POST /api/admin/translate-products {apply:true, ids?, exclude?}
 *        → translates and writes the next `STEP` products; the caller repeats
 *          while `remaining` is above zero, passing back the ids that failed
 *          as `exclude` so a product the model cannot translate is not paid
 *          for again on every round.
 *
 * A dry run writes nothing and calls no model: it counts, lists and estimates
 * the cost. An applied round records every value it replaced in the audit log
 * (`products.translated`), so a wrong translation can be traced and put back.
 * The search embedding of a translated product is cleared: it was made from
 * the old words, and Settings → Embeddings rebuilds what is missing.
 */
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/server/admin-auth";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { invalidateCatalogue } from "@/lib/data/db";
import { getOpenAIKey } from "@/lib/server/get-openai-key";
import { nonEnglishFields, type TextField } from "@/lib/product-language";
import {
  TRANSLATE_BATCH,
  estimateCostUsd,
  translateBatch,
  type Translated,
} from "@/lib/server/product-language";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Row = {
  id: string;
  name: string | null;
  brand: string | null;
  description: string | null;
  material: string | null;
  colors: string[] | null;
};

const COLUMNS = "id, name, brand, description, material, colors";
const PAGE = 1000;
/** Ids per `.in()` filter, so the query string stays well under URL limits. */
const CHUNK = 200;
/** Products one applied call takes on. */
const STEP = 40;
/** Model calls in flight at once. */
const PARALLEL = 3;
/** No new model call is started after this long: the response has 60 seconds. */
const BUDGET_MS = 40_000;
/** Rows of the dry run's list. */
const SAMPLE = 100;

async function readRows(ids: string[] | null): Promise<Row[]> {
  const rows: Row[] = [];
  if (ids) {
    for (let i = 0; i < ids.length; i += CHUNK) {
      const { data, error } = await supabase!.from("products").select(COLUMNS).in("id", ids.slice(i, i + CHUNK));
      if (error) throw new Error(error.message);
      rows.push(...((data ?? []) as Row[]));
    }
    return rows;
  }
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase!
      .from("products")
      .select(COLUMNS)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    const batch = (data ?? []) as Row[];
    rows.push(...batch);
    if (batch.length < PAGE) break;
  }
  return rows;
}

function idList(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.map((v) => String(v)).filter(Boolean))] : [];
}

/** The row's new columns. The embedding goes with the words it was made from. */
function patchOf(english: Translated, withEmbedding: boolean): Record<string, unknown> {
  return {
    ...(english.name !== undefined ? { name: english.name } : {}),
    ...(english.description !== undefined ? { description: english.description } : {}),
    ...(english.material !== undefined ? { material: english.material } : {}),
    ...(english.colors !== undefined ? { colors: english.colors } : {}),
    ...(withEmbedding ? { embedding: null } : {}),
  };
}

async function run(body: { apply?: unknown; ids?: unknown; exclude?: unknown }, adminId: string) {
  if (!isSupabaseConfigured || !supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 500 });
  }
  const apply = body.apply === true;
  const ids = idList(body.ids);
  const exclude = new Set(idList(body.exclude));

  let rows: Row[];
  try {
    rows = await readRows(ids.length ? ids : null);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Could not read the catalogue" }, { status: 500 });
  }

  const found = rows
    .map((row) => ({ row, fields: nonEnglishFields(row) }))
    .filter((f) => f.fields.length > 0);
  const byField: Record<TextField, number> = { name: 0, description: 0, material: 0, colors: 0 };
  for (const f of found) for (const field of f.fields) byField[field]++;

  if (!apply) {
    return NextResponse.json({
      mode: "dry-run",
      scanned: rows.length,
      count: found.length,
      byField,
      estimateUsd: Math.round(estimateCostUsd(found.map((f) => f.row)) * 100) / 100,
      sample: found.slice(0, SAMPLE).map((f) => ({
        id: f.row.id,
        name: f.row.name ?? "",
        brand: f.row.brand ?? "",
        fields: f.fields,
      })),
    });
  }

  const apiKey = await getOpenAIKey();
  if (!apiKey) {
    return NextResponse.json({ error: "No OpenAI key. Add one in Settings → API keys." }, { status: 400 });
  }

  const todo = found.filter((f) => !exclude.has(f.row.id)).slice(0, STEP);
  const batches: Row[][] = [];
  for (let i = 0; i < todo.length; i += TRANSLATE_BATCH) batches.push(todo.slice(i, i + TRANSLATE_BATCH).map((f) => f.row));

  const started = Date.now();
  const failures: { id: string; name: string; error: string }[] = [];
  const changes: { id: string; from: Translated; to: Translated }[] = [];
  let costUsd = 0;
  // Dropped on the first write that says the column is not there (migration
  // 007 not run): the words are still written, there is no embedding to clear.
  let withEmbedding = true;

  const work = async (batch: Row[]) => {
    let result;
    try {
      result = await translateBatch(batch, apiKey);
    } catch (e) {
      const error = e instanceof Error ? e.message.slice(0, 200) : "The model call failed";
      for (const row of batch) failures.push({ id: row.id, name: row.name ?? "", error });
      return;
    }
    costUsd += result.costUsd;
    for (const row of batch) {
      const english = result.done.get(row.id);
      if (!english) {
        failures.push({ id: row.id, name: row.name ?? "", error: result.failed.get(row.id) ?? "not translated" });
        continue;
      }
      let { error } = await supabase!.from("products").update(patchOf(english, withEmbedding)).eq("id", row.id);
      if (error && withEmbedding && /embedding/i.test(error.message)) {
        withEmbedding = false;
        ({ error } = await supabase!.from("products").update(patchOf(english, false)).eq("id", row.id));
      }
      if (error) {
        failures.push({ id: row.id, name: row.name ?? "", error: error.message });
        continue;
      }
      const from: Translated = {
        ...(english.name !== undefined ? { name: row.name ?? "" } : {}),
        ...(english.description !== undefined ? { description: row.description ?? "" } : {}),
        ...(english.material !== undefined ? { material: row.material ?? "" } : {}),
        ...(english.colors !== undefined ? { colors: row.colors ?? [] } : {}),
      };
      changes.push({ id: row.id, from, to: english });
    }
  };

  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(PARALLEL, batches.length) }, async () => {
      while (next < batches.length && Date.now() - started < BUDGET_MS) {
        await work(batches[next++]);
      }
    }),
  );

  if (changes.length) {
    const { error } = await supabase.from("admin_audit_log").insert({
      admin_id: adminId,
      action: "products.translated",
      target_type: "products",
      metadata: { count: changes.length, costUsd: Math.round(costUsd * 10000) / 10000, changes },
    });
    if (error) console.error("[translate-products] audit log:", error.message);
    invalidateCatalogue();
    try { revalidatePath("/", "layout"); } catch { /* best-effort */ }
  }

  const failedIds = new Set(failures.map((f) => f.id));
  const doneIds = new Set(changes.map((c) => c.id));
  return NextResponse.json({
    mode: "apply",
    applied: changes.length,
    failures,
    // Still to do after this round: not written, not excluded, not just failed.
    remaining: found.filter((f) => !doneIds.has(f.row.id) && !exclude.has(f.row.id) && !failedIds.has(f.row.id)).length,
    costUsd: Math.round(costUsd * 10000) / 10000,
  });
}

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return run({}, admin.userId);
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  return run(body ?? {}, admin.userId);
}
