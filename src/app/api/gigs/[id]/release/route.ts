import { NextRequest, NextResponse } from "next/server";
import { releasePayout } from "@/lib/store";

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const body = await req.json();
  try {
    const gig = await releasePayout(id, body.posterUid, body.payoutPaymentId);
    return NextResponse.json({ gig });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Release failed" },
      { status: 400 },
    );
  }
}
