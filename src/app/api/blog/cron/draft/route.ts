import { NextResponse } from "next/server";
import { runBlogAuto } from "@/lib/server/blog-auto/run";

export const dynamic = "force-dynamic";
/** Three model calls at most (write, fix, expand), each capped at 90 s. */
export const maxDuration = 300;

/**
 * Automatic Journal article (G2-29): writes the next topic from the plan as an
 * unpublished draft for goo-studio → Blog. See docs/wiki/journal.md.
 *
 * Triggered by a Coolify Scheduled Task three times a week (Mon, Wed, Fri). Auth as the billing
 * cron: GET with `Authorization: Bearer $CRON_SECRET`. `?dry=1` writes the
 * article and returns it without saving — it still costs one to three model calls.
 *
 * Answers 200 for a draft, a dry run or a deliberate skip (the monthly limit,
 * no topic left), 502 when the article could not be written or saved, so the
 * task's `curl --fail-with-body` marks a real failure and logs the reason.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const dry = new URL(req.url).searchParams.get("dry") === "1";
  const result = await runBlogAuto({ dry });
  return NextResponse.json(result, { status: result.status === "failed" ? 502 : 200 });
}
