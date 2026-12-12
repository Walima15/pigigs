import { NextRequest, NextResponse } from "next/server";
import { submitProof } from "@/lib/store";

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const body = await req.json();
  try {
    const gig = await submitProof(
      id,
      body.solverUid,
      body.proofUrl || "",
      body.proofNote || "",
    );
    return NextResponse.json({ gig });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Proof failed" },
      { status: 400 },
    );
  }
}
