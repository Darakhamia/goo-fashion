import { supabase, isSupabaseConfigured } from "@/lib/supabase";

/**
 * Whether a shared look with this id is stored — one indexed lookup by primary
 * key, without the pieces and their products that `getUserLookById` reads.
 * The page uses it to answer 404 before it starts streaming (G2-126).
 * An id that is not a uuid makes PostgREST answer with an error: that is
 * "no such look", the same as `getUserLookById` returning null for it.
 */
export async function lookRowExists(id: string): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase) return false;
  const { data, error } = await supabase
    .from("user_looks")
    .select("id")
    .eq("id", id)
    .maybeSingle();
  return !error && !!data;
}
