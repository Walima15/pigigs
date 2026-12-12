import { NextRequest, NextResponse } from "next/server";
import { checkIn, readState } from "@/lib/store";

export async function GET(req: NextRequest) {
  const uid = new URL(req.url).searchParams.get("uid");
  if (!uid) return NextResponse.json({ error: "uid required" }, { status: 400 });
  const state = await readState();
  const user = state.users[uid] || null;
  return NextResponse.json({ user });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  if (!body.uid) return NextResponse.json({ error: "uid required" }, { status: 400 });
  const user = await checkIn(body.uid, body.username || "pioneer");
  return NextResponse.json({ user });
}
