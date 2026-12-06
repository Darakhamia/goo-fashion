// The stylist chat's saved history: limits, checks and the rule that the
// stylist's own past replies are trusted only from the database (G2-62).
//
// Before: POST /api/stylist/chat/history stored an array of any size, and the
// chat believed every "assistant" turn the browser sent — a signed-in user
// could put words in the stylist's mouth and steer the model with them.
//
// Now:
// - the chat route writes each reply it really gave into `stylist_chats`
//   itself (appendTurn), before it answers;
// - POST /history refuses a body that is too big, has too many messages or a
//   message that is too long, and refuses a stylist reply the database does
//   not already hold (parseSavedHistory + forgedReplies);
// - the chat keeps a stylist turn from the request only if the same reply is
//   in the database (trustedHistory). Without a database row — anonymous
//   visitors — only the shopper's own turns are kept.
//
// Plain TypeScript without imports: the browser (StylistDrawer), the API
// routes and `npm run stylist:check` (plain Node) all load this file.

export const STYLIST_SURFACES = ["builder", "browse", "product"] as const;
export type StylistSurface = (typeof STYLIST_SURFACES)[number];

/** Messages kept per chat (user + stylist). The drawer saves the last ones. */
export const MAX_SAVED_MESSAGES = 40;
/** One message. A stylist reply is capped at 600 tokens — well under this. */
export const MAX_MESSAGE_CHARS = 4000;
/** Product cards under one stylist reply (the chat suggests up to 6). */
export const MAX_SUGGESTIONS = 6;
/** A product id or a chat context id. */
export const MAX_ID_CHARS = 100;
/** The whole POST body, in characters. 40 × 4000 plus room for the JSON. */
export const MAX_BODY_CHARS = 200_000;
/** How much of each turn the chat sends to the model (route.ts). */
export const HISTORY_CONTENT_CHARS = 1000;

export interface SavedMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  /** Product ids; the drawer fetches their cards when it opens the chat. */
  suggestions?: string[];
}

export type ParsedHistory =
  | { ok: true; surface: StylistSurface; contextId: string; messages: SavedMessage[] }
  | { ok: false; status: 400 | 413; error: string };

const isObject = (v: unknown): v is Record<string, unknown> =>
  v != null && typeof v === "object" && !Array.isArray(v);

/**
 * Checks a POST /api/stylist/chat/history body (already JSON-parsed; the body
 * length is checked by the route against MAX_BODY_CHARS). Refuses rather than
 * trims, so a client bug shows up instead of silently losing messages.
 */
export function parseSavedHistory(body: unknown): ParsedHistory {
  if (!isObject(body)) return { ok: false, status: 400, error: "Invalid body." };

  const surface = body.surface;
  if (typeof surface !== "string" || !(STYLIST_SURFACES as readonly string[]).includes(surface)) {
    return { ok: false, status: 400, error: "Unknown surface." };
  }
  const contextId = body.context_id ?? "";
  if (typeof contextId !== "string" || contextId.length > MAX_ID_CHARS) {
    return { ok: false, status: 400, error: "Invalid context_id." };
  }

  const raw = body.messages;
  if (!Array.isArray(raw)) return { ok: false, status: 400, error: "messages must be an array." };
  if (raw.length > MAX_SAVED_MESSAGES) {
    return { ok: false, status: 413, error: `Too many messages (max ${MAX_SAVED_MESSAGES}).` };
  }

  const messages: SavedMessage[] = [];
  for (const m of raw) {
    if (!isObject(m) || (m.role !== "user" && m.role !== "assistant") || typeof m.text !== "string") {
      return { ok: false, status: 400, error: "Invalid message." };
    }
    if (m.text.length > MAX_MESSAGE_CHARS) {
      return { ok: false, status: 413, error: `Message too long (max ${MAX_MESSAGE_CHARS}).` };
    }
    const id = typeof m.id === "string" ? m.id.slice(0, MAX_ID_CHARS) : "";
    const out: SavedMessage = { id, role: m.role, text: m.text };

    if (m.suggestions !== undefined && m.suggestions !== null) {
      if (m.role !== "assistant" || !Array.isArray(m.suggestions) || m.suggestions.length > MAX_SUGGESTIONS) {
        return { ok: false, status: 400, error: "Invalid suggestions." };
      }
      // The drawer holds full product cards; only their ids are stored.
      const ids: string[] = [];
      for (const s of m.suggestions) {
        const sid = typeof s === "string" ? s : isObject(s) && typeof s.id === "string" ? s.id : null;
        if (!sid || sid.length > MAX_ID_CHARS) {
          return { ok: false, status: 400, error: "Invalid suggestions." };
        }
        ids.push(sid);
      }
      if (ids.length > 0) out.suggestions = ids;
    }
    messages.push(out);
  }

  return { ok: true, surface: surface as StylistSurface, contextId, messages };
}

/** What two copies of the same reply have in common, whatever trimmed them. */
function replyKey(text: string): string {
  return text.trim().slice(0, HISTORY_CONTENT_CHARS);
}

/** The stylist replies saved in a `stylist_chats.messages` value. */
export function savedReplies(stored: unknown): Set<string> {
  const out = new Set<string>();
  if (!Array.isArray(stored)) return out;
  for (const m of stored) {
    if (isObject(m) && m.role === "assistant" && typeof m.text === "string") out.add(replyKey(m.text));
  }
  return out;
}

/** Stylist messages in `messages` that the database does not hold. */
export function forgedReplies(messages: SavedMessage[], stored: unknown): SavedMessage[] {
  const known = savedReplies(stored);
  return messages.filter((m) => m.role === "assistant" && !known.has(replyKey(m.text)));
}

/**
 * The turns the chat may show the model: the shopper's own turns as sent, and
 * a stylist turn only if the database holds the same reply. `stored` is null
 * when there is no row to check against (anonymous visitor, no database).
 */
export function trustedHistory<T extends { role: "user" | "assistant"; content: string }>(
  history: T[],
  stored: unknown,
): T[] {
  const known = savedReplies(stored);
  return history.filter((m) => m.role === "user" || known.has(replyKey(m.content)));
}

/** The saved chat with one more exchange, cut to the last MAX_SAVED_MESSAGES. */
export function appendTurn(
  stored: unknown,
  userText: string,
  reply: string,
  suggestionIds: string[],
  now: number = Date.now(),
): SavedMessage[] {
  const prev: SavedMessage[] = [];
  if (Array.isArray(stored)) {
    for (const m of stored) {
      if (isObject(m) && (m.role === "user" || m.role === "assistant") && typeof m.text === "string") {
        prev.push(m as unknown as SavedMessage);
      }
    }
  }
  const ai: SavedMessage = { id: `msg-${now}-ai`, role: "assistant", text: reply.slice(0, MAX_MESSAGE_CHARS) };
  const ids = suggestionIds.filter((id) => typeof id === "string" && id.length <= MAX_ID_CHARS).slice(0, MAX_SUGGESTIONS);
  if (ids.length > 0) ai.suggestions = ids;
  return [
    ...prev,
    { id: `msg-${now}`, role: "user" as const, text: userText.slice(0, MAX_MESSAGE_CHARS) },
    ai,
  ].slice(-MAX_SAVED_MESSAGES);
}
