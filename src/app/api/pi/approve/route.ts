import { NextRequest, NextResponse } from "next/server";
import { approvePayment, isSandboxMode } from "@/lib/pi";
import { fundGig, recordPayment, getGig } from "@/lib/store";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { paymentId, gigId } = body as { paymentId?: string; gigId?: string };
  if (!paymentId) {
    return NextResponse.json({ error: "paymentId required" }, { status: 400 });
  }

  const result = await approvePayment(paymentId);
  if (!result.ok) {
    return NextResponse.json({ error: result.error || "Approve failed" }, { status: 502 });
  }

  await recordPayment({
    paymentId,
    gigId: gigId || "unknown",
    amount: 0,
    memo: "Gig funding escrow",
    direction: "U2A",
    status: "approved",
    sandbox: result.sandbox,
  });

  if (gigId) {
    const existing = await getGig(gigId);
    if (existing) {
      const amount = existing.rewardPi;
      await recordPayment({
        paymentId,
        gigId,
        amount,
        memo: `Fund gig: ${existing.title}`,
        direction: "U2A",
        status: "approved",
        sandbox: result.sandbox,
      });
    }
  }

  return NextResponse.json({
    ok: true,
    sandbox: result.sandbox || isSandboxMode(),
    payment: result.payment,
    mode: result.sandbox ? "Sandbox Demo Mode" : "Live Pi Platform",
  });
}
