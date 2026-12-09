import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { isSupabaseConfigured } from "@/lib/supabase";
import { requireAdmin } from "@/lib/server/admin-auth";
import { logAdminAction } from "@/lib/server/audit";
import { clerkClient } from "@clerk/nextjs/server";
import { getOutfitById, readHomepageLookId, writeHomepageLookId } from "@/lib/data/db";

// The look on the homepage's first screen (G2-79). One outfit id, or none:
// then the homepage takes the look of the day from those marked "Feature on
// homepage".

// GET /api/admin/homepage-look → { lookId: string | null }
// A failed read is a 500, not "none": Settings would otherwise show the
// look of the day while another look is live, and Save would clear it.
export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id, error } = await readHomepageLookId();
  if (error) {
    return NextResponse.json(
      { error: `Could not read the homepage look: ${error}` },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
  return NextResponse.json({ lookId: id }, { headers: { "Cache-Control": "no-store" } });
}

// POST /api/admin/homepage-look  Body: { lookId: string | null }
export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isSupabaseConfigured) {
    return NextResponse.json({ error: "Database not configured" }, { status: 501 });
  }

  const body = (await req.json().catch(() => null)) as { lookId?: unknown } | null;
  if (!body || typeof body !== "object" || !("lookId" in body)) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  const raw = body.lookId;
  if (raw !== null && typeof raw !== "string") {
    return NextResponse.json({ error: "lookId must be a string or null" }, { status: 400 });
  }
  const lookId = raw?.trim() || null;

  // Only a published look can be chosen.
  if (lookId && !(await getOutfitById(lookId))) {
    return NextResponse.json({ error: "That look is not published." }, { status: 404 });
  }

  const error = await writeHomepageLookId(lookId);
  if (error) return NextResponse.json({ error }, { status: 500 });

  // The homepage is cached (ISR); show the new look on the next load.
  revalidatePath("/");

  try {
    const cc = await clerkClient();
    const adminUser = await cc.users.getUser(admin.userId);
    void logAdminAction({
      admin_id: admin.userId,
      admin_email: adminUser.emailAddresses[0]?.emailAddress,
      action: "settings.homepage_look_updated",
      target_type: "outfit",
      target_id: lookId ?? undefined,
      metadata: { lookId },
    });
  } catch {
    /* non-critical */
  }

  return NextResponse.json({ ok: true, lookId });
}
