import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { MAX_BODY_CHARS, forgedReplies, parseSavedHistory } from "@/lib/stylist-history";
import { loadSavedChats } from "@/lib/server/stylist/saved-chats";

// ── GET /api/stylist/chat/history ─────────────────────────────────────────────
// Returns the saved chat messages for the current user + surface + context.
// Unauthenticated users receive an empty array (drawer still works, no history).

export async function GET(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ messages: [] });
  }

  if (!isSupabaseConfigured || !supabase) {
    return NextResponse.json({ messages: [] });
  }

  const { searchParams } = new URL(req.url);
  const surface = searchParams.get("surface") ?? "";
  const contextId = searchParams.get("context_id") ?? "";

  try {
    const { data, error } = await supabase
      .from("stylist_chats")
      .select("messages")
      .eq("user_id", userId)
      .eq("surface", surface)
      .eq("context_id", contextId)
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json({ messages: [] });
    }

    return NextResponse.json({ messages: Array.isArray(data.messages) ? data.messages : [] });
  } catch {
    return NextResponse.json({ messages: [] });
  }
}

// ── POST /api/stylist/chat/history ────────────────────────────────────────────
// Saves the chat for the current user + surface + context, replacing the row.
// Limits and checks: src/lib/stylist-history.ts (G2-62). A body that is too
// big, has too many or too long messages, or carries a stylist reply that the
// chat route did not write into one of the user's chats itself, is refused.
// Unauthenticated or Supabase-unconfigured: silently no-ops (returns 200).

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ ok: true });
  }

  if (!isSupabaseConfigured || !supabase) {
    return NextResponse.json({ ok: true });
  }

  const text = await req.text().catch(() => "");
  if (text.length > MAX_BODY_CHARS) {
    return NextResponse.json({ error: "Body too large." }, { status: 413 });
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Invalid body." }, { status: 400 });
  }

  const parsed = parseSavedHistory(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }
  const { surface, contextId, messages } = parsed;

  try {
    // Stylist replies are written by /api/stylist/chat; the browser may only
    // send back ones the user's saved chats already hold.
    const saved = await loadSavedChats(userId, surface, contextId);
    if (forgedReplies(messages, saved.all).length > 0) {
      return NextResponse.json({ error: "Unknown stylist reply." }, { status: 400 });
    }

    await supabase.from("stylist_chats").upsert(
      {
        user_id: userId,
        surface,
        context_id: contextId,
        messages,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,surface,context_id" }
    );
  } catch {
    // Silently ignore DB errors — chat still works, just won't be persisted
  }

  return NextResponse.json({ ok: true });
}
