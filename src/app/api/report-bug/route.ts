import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import { requireAdmin } from "@/lib/server/admin-auth";
import { checkNamedRateLimit } from "@/lib/server/rate-limit";
import { sendAdminAlert, type AlertAttachment, type AlertChannel } from "@/lib/server/billing-alerts";

/*
 * The "Bug" button's form (/report) lands here (G2-53). The report goes to the
 * admins as a letter — the same Resend account and the same recipients as the
 * service alerts (lib/server/health-alerts). No AI call, no outside tracker.
 *
 * Guarding the inbox: only the team may send — the same people as the admin
 * panel (requireAdmin), G2-87 — and each person gets
 * REPORTS_PER_HOUR an hour. Upstash counts that across restarts when it is
 * configured; production may run without it (G2-50), so this process also
 * counts in memory — per person, and ALL_REPORTS_PER_HOUR for everyone
 * together, so a script with many accounts still cannot flood the inbox.
 */

const REPORTS_PER_HOUR = 5;
const ALL_REPORTS_PER_HOUR = 30;
const HOUR_MS = 60 * 60 * 1000;
const MAX_DESCRIPTION_CHARS = 4_000;
const MAX_FIELD_CHARS = 300;
// ~3.6 MB of image once decoded; Resend takes up to 40 MB per letter.
const MAX_SCREENSHOT_BASE64_CHARS = 5_000_000;
const SCREENSHOT_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/webp": "webp",
};
const PRIORITIES = ["urgent", "high", "medium", "low"];

const CHANNEL: AlertChannel = {
  label: "Bug report",
  tag: "GOO bug",
  footer: "Sent from the Bug button on goo-fashion.com (/report).",
};

/** When reports were accepted in the last hour: per user id, and "*" for everyone. */
const recent = new Map<string, number[]>();

function takeSlot(key: string, cap: number, now: number): number {
  const times = (recent.get(key) ?? []).filter((t) => now - t < HOUR_MS);
  recent.set(key, times);
  if (times.length >= cap) return Math.ceil((times[0] + HOUR_MS - now) / 1000);
  return 0;
}

/** 0 if this report may go now (and counts it), otherwise seconds to wait. */
function memoryLimit(userId: string, now = Date.now()): number {
  const wait = Math.max(takeSlot(userId, REPORTS_PER_HOUR, now), takeSlot("*", ALL_REPORTS_PER_HOUR, now));
  if (wait > 0) return wait;
  recent.get(userId)!.push(now);
  recent.get("*")!.push(now);
  return 0;
}

function field(value: unknown, fallback: string): string {
  const s = typeof value === "string" ? value.trim() : "";
  return s ? s.slice(0, MAX_FIELD_CHARS) : fallback;
}

function tooMany(seconds: number) {
  return NextResponse.json(
    { error: `Too many bug reports. Try again in ${Math.ceil(seconds / 60)} min.` },
    { status: 429, headers: { "Retry-After": String(seconds) } },
  );
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Bug reports are for the GOO team." }, { status: 403 });
    }
    const { userId } = admin;

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Description is required" }, { status: 400 });
    }
    const { description, url, section, priority, screenshotBase64, screenshotMime } = body;

    if (typeof description !== "string" || !description.trim()) {
      return NextResponse.json({ error: "Description is required" }, { status: 400 });
    }
    if (description.length > MAX_DESCRIPTION_CHARS) {
      return NextResponse.json(
        { error: `Description must be under ${MAX_DESCRIPTION_CHARS} characters.` },
        { status: 413 },
      );
    }
    if (typeof screenshotBase64 === "string" && screenshotBase64.length > MAX_SCREENSHOT_BASE64_CHARS) {
      return NextResponse.json({ error: "Screenshot is too large." }, { status: 413 });
    }

    const limit = await checkNamedRateLimit(req, {
      name: "report-bug",
      requests: REPORTS_PER_HOUR,
      window: "1 h",
      key: userId,
    });
    if (!limit.allowed) return tooMany(limit.retryAfterSeconds);
    const wait = memoryLimit(userId);
    if (wait > 0) return tooMany(wait);

    const user = await currentUser().catch(() => null);
    const account = user?.emailAddresses[0]?.emailAddress ?? userId;
    // Who sent it comes from the account, not from the form (G2-87).
    const name = [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "—";
    const level = PRIORITIES.includes(priority) ? (priority as string) : "medium";
    const text = description.trim();
    const firstLine = text.split("\n")[0].slice(0, 80);

    const attachments: AlertAttachment[] = [];
    const ext = typeof screenshotMime === "string" ? SCREENSHOT_EXT[screenshotMime] : undefined;
    if (typeof screenshotBase64 === "string" && screenshotBase64 && ext) {
      attachments.push({ filename: `screenshot.${ext}`, content: screenshotBase64 });
    }

    const lines = [
      `Priority: ${level}`,
      `Section: ${field(section, "—")}`,
      `Page: ${field(url, "not given")}`,
      `From: ${name} (account ${account})`,
      "",
      ...text.split("\n"),
      ...(attachments.length > 0 ? ["", "Screenshot attached."] : []),
    ];

    const sent = await sendAdminAlert(`${level}: ${firstLine}`, lines, CHANNEL, attachments);
    if (!sent) {
      // sendAdminAlert has already written the whole report to the server log.
      return NextResponse.json(
        { error: "The report could not be emailed. It is saved in the server log; tell the team." },
        { status: 503 },
      );
    }
    return NextResponse.json({ sent: true });
  } catch (err) {
    console.error("report-bug unhandled error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
