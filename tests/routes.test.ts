import { beforeEach, describe, expect, it } from "vitest";
import { POST as approve } from "@/app/api/pi/approve/route";
import { POST as complete } from "@/app/api/pi/complete/route";
import { POST as createGig, GET as listGigs } from "@/app/api/gigs/route";
import { POST as claim } from "@/app/api/gigs/[id]/claim/route";
import { POST as proof } from "@/app/api/gigs/[id]/proof/route";
import { POST as release } from "@/app/api/gigs/[id]/release/route";
import { POST as streak } from "@/app/api/streak/route";
import { resetState } from "@/lib/store";
import { NextRequest } from "next/server";

function jsonReq(url: string, body: unknown) {
  return new NextRequest(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(async () => {
  process.env.PIGIGS_DATA_DIR = `/tmp/pigigs-route-${process.pid}`;
  process.env.PI_FORCE_SANDBOX = "true";
  delete process.env.PI_API_KEY;
  await resetState();
});

describe("API routes", () => {
  it("creates gig then approve+complete funds it", async () => {
    const created = await createGig(
      jsonReq("http://localhost/api/gigs", {
        title: "API gig",
        description: "desc",
        category: "Translation",
        rewardPi: 4,
        turnaroundHours: 6,
        checklist: [{ label: "Text", required: true }],
        posterUid: "p1",
        posterUsername: "poster",
      }),
    );
    expect(created.status).toBe(201);
    const { gig } = await created.json();

    const approved = await approve(
      jsonReq("http://localhost/api/pi/approve", {
        paymentId: "api-pay-1",
        gigId: gig.id,
      }),
    );
    expect(approved.status).toBe(200);
    const a = await approved.json();
    expect(a.ok).toBe(true);
    expect(a.sandbox).toBe(true);

    const completed = await complete(
      jsonReq("http://localhost/api/pi/complete", {
        paymentId: "api-pay-1",
        txid: "tx-api-1",
        gigId: gig.id,
      }),
    );
    expect(completed.status).toBe(200);
    const c = await completed.json();
    expect(c.gig.status).toBe("funded");

    const claimed = await claim(
      jsonReq(`http://localhost/api/gigs/${gig.id}/claim`, {
        solverUid: "s1",
        solverUsername: "solver",
      }),
      { params: Promise.resolve({ id: gig.id }) },
    );
    expect(claimed.status).toBe(200);

    const submitted = await proof(
      jsonReq(`http://localhost/api/gigs/${gig.id}/proof`, {
        solverUid: "s1",
        proofUrl: "https://example.com",
        proofNote: "done",
      }),
      { params: Promise.resolve({ id: gig.id }) },
    );
    expect(submitted.status).toBe(200);

    const released = await release(
      jsonReq(`http://localhost/api/gigs/${gig.id}/release`, {
        posterUid: "p1",
        payoutPaymentId: "payout-x",
      }),
      { params: Promise.resolve({ id: gig.id }) },
    );
    expect(released.status).toBe(200);
    const r = await released.json();
    expect(r.gig.status).toBe("completed");
  });

  it("lists gigs and check-in streak", async () => {
    const listed = await listGigs(new NextRequest("http://localhost/api/gigs"));
    const data = await listed.json();
    expect(data.gigs.length).toBeGreaterThan(0);

    const s = await streak(
      jsonReq("http://localhost/api/streak", {
        uid: "streak-user",
        username: "streaker",
      }),
    );
    const su = await s.json();
    expect(su.user.streakDays).toBeGreaterThanOrEqual(1);
  });
});
