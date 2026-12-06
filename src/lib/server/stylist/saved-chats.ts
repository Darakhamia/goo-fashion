import { supabase, isSupabaseConfigured } from "@/lib/supabase";

/** As many chats as the drawer's history list shows (/api/stylist/chat/sessions). */
const RECENT_CHATS = 30;

export interface SavedChats {
  /** `messages` of this surface + context's row, or null when there is none. */
  current: unknown;
  /**
   * Every message of the user's recent chats plus the current one. A stylist
   * reply is trusted if it is anywhere here: the drawer can open an old chat
   * from its history list and carry on with it on another page (G2-62).
   */
  all: unknown[];
}

/**
 * The user's saved stylist chats, read with the service key. Throws on a
 * database error so the caller can decide what an unknown state means.
 */
export async function loadSavedChats(
  userId: string,
  surface: string,
  contextId: string,
): Promise<SavedChats> {
  if (!isSupabaseConfigured || !supabase) return { current: null, all: [] };
  const [cur, recent] = await Promise.all([
    supabase
      .from("stylist_chats")
      .select("messages")
      .eq("user_id", userId)
      .eq("surface", surface)
      .eq("context_id", contextId)
      .maybeSingle(),
    supabase
      .from("stylist_chats")
      .select("messages")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .limit(RECENT_CHATS),
  ]);
  if (cur.error) throw cur.error;
  if (recent.error) throw recent.error;
  const current = cur.data?.messages ?? null;
  const rows = [current, ...(recent.data ?? []).map((r) => r.messages)];
  return { current, all: rows.flatMap((m) => (Array.isArray(m) ? m : [])) };
}
