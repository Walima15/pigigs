/**
 * Pi Platform API helpers (server-side).
 * When PI_API_KEY is missing or sandbox mode is forced, we run a labeled
 * Sandbox Demo Mode so judges can exercise the full flow on desktop.
 */

const PI_API_BASE = process.env.PI_API_BASE || "https://api.minepi.com/v2";

export function isSandboxMode(): boolean {
  if (process.env.PI_FORCE_SANDBOX === "true") return true;
  if (!process.env.PI_API_KEY) return true;
  return false;
}

export function getPiApiKey(): string | undefined {
  return process.env.PI_API_KEY || undefined;
}

export async function approvePayment(paymentId: string): Promise<{
  ok: boolean;
  sandbox: boolean;
  payment?: unknown;
  error?: string;
}> {
  const sandbox = isSandboxMode();
  if (sandbox) {
    return {
      ok: true,
      sandbox: true,
      payment: {
        identifier: paymentId,
        status: { developer_approved: true },
        network: "sandbox",
      },
    };
  }

  const key = getPiApiKey()!;
  const res = await fetch(`${PI_API_BASE}/payments/${paymentId}/approve`, {
    method: "POST",
    headers: {
      Authorization: `Key ${key}`,
      "Content-Type": "application/json",
    },
  });
  if (!res.ok) {
    const text = await res.text();
    return { ok: false, sandbox: false, error: text || res.statusText };
  }
  return { ok: true, sandbox: false, payment: await res.json() };
}

export async function completePayment(
  paymentId: string,
  txid: string,
): Promise<{
  ok: boolean;
  sandbox: boolean;
  payment?: unknown;
  error?: string;
}> {
  const sandbox = isSandboxMode();
  if (sandbox) {
    return {
      ok: true,
      sandbox: true,
      payment: {
        identifier: paymentId,
        status: {
          developer_approved: true,
          transaction_verified: true,
          developer_completed: true,
        },
        transaction: { txid, verified: true },
        network: "sandbox",
      },
    };
  }

  const key = getPiApiKey()!;
  const res = await fetch(`${PI_API_BASE}/payments/${paymentId}/complete`, {
    method: "POST",
    headers: {
      Authorization: `Key ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ txid }),
  });
  if (!res.ok) {
    const text = await res.text();
    return { ok: false, sandbox: false, error: text || res.statusText };
  }
  return { ok: true, sandbox: false, payment: await res.json() };
}

export async function verifyAccessToken(accessToken: string): Promise<{
  ok: boolean;
  user?: { uid: string; username?: string };
  error?: string;
}> {
  if (isSandboxMode()) {
    return {
      ok: true,
      user: { uid: "sandbox-user", username: "sandbox_pioneer" },
    };
  }
  const res = await fetch(`${PI_API_BASE}/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    return { ok: false, error: await res.text() };
  }
  const data = (await res.json()) as { uid: string; username?: string };
  return { ok: true, user: data };
}
