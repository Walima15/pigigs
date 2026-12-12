import { NextRequest, NextResponse } from "next/server";
import { createGig, listGigs } from "@/lib/store";
import type { GigCategory } from "@/lib/types";
import { CATEGORIES } from "@/lib/types";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const category = (searchParams.get("category") || "All") as GigCategory | "All";
  const q = searchParams.get("q") || undefined;
  const status = searchParams.get("status") || undefined;
  const gigs = await listGigs({ category, q, status });
  return NextResponse.json({ gigs, sandbox: !process.env.PI_API_KEY });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const {
    title,
    description,
    category,
    rewardPi,
    turnaroundHours,
    checklist,
    posterUid,
    posterUsername,
  } = body;

  if (!title || !description || !category || !rewardPi || !posterUid) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }
  if (!CATEGORIES.includes(category)) {
    return NextResponse.json({ error: "Invalid category" }, { status: 400 });
  }
  if (typeof rewardPi !== "number" || rewardPi <= 0) {
    return NextResponse.json({ error: "rewardPi must be > 0" }, { status: 400 });
  }

  const gig = await createGig({
    title,
    description,
    category,
    rewardPi,
    turnaroundHours: turnaroundHours || 24,
    checklist: Array.isArray(checklist) && checklist.length
      ? checklist
      : [{ label: "Proof of completion", required: true }],
    posterUid,
    posterUsername: posterUsername || "pioneer",
  });

  return NextResponse.json({ gig }, { status: 201 });
}
