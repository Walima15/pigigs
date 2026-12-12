import { beforeEach, describe, expect, it } from "vitest";
import { approvePayment, completePayment, isSandboxMode } from "@/lib/pi";

beforeEach(() => {
  delete process.env.PI_API_KEY;
  process.env.PI_FORCE_SANDBOX = "true";
});

describe("Pi payment helpers", () => {
  it("runs sandbox approve without API key", async () => {
    expect(isSandboxMode()).toBe(true);
    const res = await approvePayment("pay-sandbox-1");
    expect(res.ok).toBe(true);
    expect(res.sandbox).toBe(true);
  });

  it("runs sandbox complete without API key", async () => {
    const res = await completePayment("pay-sandbox-1", "txid-abc");
    expect(res.ok).toBe(true);
    expect(res.sandbox).toBe(true);
    expect((res.payment as { transaction?: { txid: string } }).transaction?.txid).toBe(
      "txid-abc",
    );
  });
});
