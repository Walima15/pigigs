import { NextRequest, NextResponse } from "next/server";
import { claimGig } from "@/lib/store";

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const body = await req.json();
  try {
    const gig = await claimGig(id, body.solverUid, body.solverUsername || "solver");
    return NextResponse.json({ gig });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Claim failed" },
      { status: 400 },
    );
  }
}
