/**
 * Calling a counting function in the database, with a way back (G2-57).
 *
 * Screens that used to read the whole catalogue to show a few kilobytes now
 * ask a function from migration 042 for the answer. A database the code was
 * deployed ahead of does not have it yet; then the caller gets `null` and
 * reads the old, slow way, so nothing breaks while the migration is pending.
 */
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

/** "No such function": PostgREST's schema cache, and Postgres itself. */
const MISSING_FUNCTION = new Set(["PGRST202", "42883"]);

const warned = new Set<string>();

/**
 * The function's answer; `null` when there is no database or the function is
 * not there yet. Any other failure throws, as the old read would have failed.
 */
export async function callDbFunction<T>(name: string, args: Record<string, unknown> = {}): Promise<T | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase.rpc(name, args);
  if (error) {
    if (error.code && MISSING_FUNCTION.has(error.code)) {
      if (!warned.has(name)) {
        warned.add(name);
        console.warn(`[db] ${name}() is not in the database — reading the slow way. Run supabase/migrations/042_small_answers.sql.`);
      }
      return null;
    }
    throw new Error(`${name}: ${error.message}`);
  }
  return data as T;
}
