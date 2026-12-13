import { NextResponse } from "next/server";
import { getAllColorGroups } from "@/lib/data/db";
import { PUBLIC_LIST_CACHE } from "@/lib/server/cache-headers";

export async function GET() {
  const groups = await getAllColorGroups();
  return NextResponse.json(groups, { headers: { "Cache-Control": PUBLIC_LIST_CACHE } });
}
