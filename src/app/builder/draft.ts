/**
 * The builder's last unsaved look on this device (G2-172). The address keeps a
 * look (`?top=…&bottom=…&shoes=…`), but the "Builder" link in the header opens
 * a bare `/builder`, and the look was gone. Now the builder also keeps the same
 * ids here and a bare `/builder` starts from them.
 *
 * Only the ids, as the address has them: each slot's piece and its picked
 * colour (`top`, `top_variant`, …). No names, prices or photos — the builder
 * fetches the cards by id, and a piece that is no longer there is skipped.
 */
export const BUILDER_DRAFT_KEY = "goo-builder-draft";

/** A value that can be an id; anything else in storage is ignored. */
const isId = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 200;

/** The draft's fields among `params`: each slot and its `_variant`. */
export function draftOf(params: URLSearchParams, slots: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const slot of slots) {
    const piece = params.get(slot);
    if (!piece) continue;
    out[slot] = piece;
    const variant = params.get(`${slot}_variant`);
    if (variant) out[`${slot}_variant`] = variant;
  }
  return out;
}

/** Keeps the draft; an empty one removes the key. */
export function writeDraft(draft: Record<string, string>): void {
  try {
    if (Object.keys(draft).length === 0) localStorage.removeItem(BUILDER_DRAFT_KEY);
    else localStorage.setItem(BUILDER_DRAFT_KEY, JSON.stringify(draft));
  } catch { /* private mode or storage full: the address still has the look */ }
}

/** The saved draft as address params, or null when there is none to use. */
export function readDraft(slots: readonly string[]): URLSearchParams | null {
  let raw: unknown;
  try {
    raw = JSON.parse(localStorage.getItem(BUILDER_DRAFT_KEY) ?? "null");
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object") return null;
  const params = new URLSearchParams();
  const rec = raw as Record<string, unknown>;
  for (const slot of slots) {
    const piece = rec[slot];
    if (!isId(piece)) continue;
    params.set(slot, piece);
    const variant = rec[`${slot}_variant`];
    if (isId(variant)) params.set(`${slot}_variant`, variant);
  }
  return params.toString() ? params : null;
}
