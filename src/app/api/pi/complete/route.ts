import { NextRequest, NextResponse } from "next/server";
import { completePayment, isSandboxMode } from "@/lib/pi";
import { fundGig, recordPayment } from "@/lib/store";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { paymentId, txid, gigId } = body as {
    paymentId?: string;
    txid?: string;
    gigId?: string;
  };
  if (!paymentId || !txid) {
    return NextResponse.json({ error: "paymentId and txid required" }, { status: 400 });
  }

  const result = await completePayment(paymentId, txid);
  if (!result.ok) {
    return NextResponse.json({ error: result.error || "Complete failed" }, { status: 502 });
  }

  let gig = null;
  if (gigId) {
    gig = await fundGig(gigId, paymentId);
  }

  await recordPayment({
    paymentId,
    gigId: gigId || "unknown",
    amount: gig?.rewardPi || 0,
    memo: gig ? `Funded: ${gig.title}` : "Payment completed",
    direction: "U2A",
    status: "completed",
    txid,
    sandbox: result.sandbox,
    completedAt: new Date().toISOString(),
  });

  return NextResponse.json({
    ok: true,
    sandbox: result.sandbox || isSandboxMode(),
    payment: result.payment,
    gig,
    mode: result.sandbox ? "Sandbox Demo Mode" : "Live Pi Platform",
  });
}
