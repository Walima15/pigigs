import { NextRequest, NextResponse } from "next/server";
import { isSandboxMode, verifyAccessToken } from "@/lib/pi";
import { upsertUser, readState } from "@/lib/store";

export async function GET() {
  return NextResponse.json({
    sandbox: isSandboxMode(),
    hasApiKey: Boolean(process.env.PI_API_KEY),
    piBrowserHint: "Open this app inside Pi Browser for live Pi Auth & Payments.",
  });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { accessToken, uid, username } = body as {
    accessToken?: string;
    uid?: string;
    username?: string;
  };

  if (accessToken) {
    const verified = await verifyAccessToken(accessToken);
    if (!verified.ok || !verified.user) {
      return NextResponse.json({ error: verified.error || "Invalid token" }, { status: 401 });
    }
    const user = await upsertUser(
      verified.user.uid,
      verified.user.username || username || "pioneer",
    );
    return NextResponse.json({ user, sandbox: isSandboxMode(), verified: true });
  }

  if (!uid) return NextResponse.json({ error: "uid or accessToken required" }, { status: 400 });
  const user = await upsertUser(uid, username || "pioneer");
  const state = await readState();
  return NextResponse.json({
    user: state.users[uid] || user,
    sandbox: isSandboxMode(),
    verified: false,
  });
}
