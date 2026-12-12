import { NextRequest, NextResponse } from "next/server";
import { getGig } from "@/lib/store";

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const gig = await getGig(id);
  if (!gig) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ gig });
}
