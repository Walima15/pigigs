"use client";

import { useCallback, useEffect, useState } from "react";
import type { PiAuthResult, PiPaymentDTO, PiUser } from "@/lib/pi-types";

const SDK_URL = "https://sdk.minepi.com/pi-sdk.js";

function loadSdk(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") return resolve();
    if (window.Pi) return resolve();
    const existing = document.querySelector(`script[src="${SDK_URL}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("Pi SDK failed to load")));
      return;
    }
    const script = document.createElement("script");
    script.src = SDK_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Pi SDK failed to load"));
    document.head.appendChild(script);
  });
}

function detectPiBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /PiBrowser/i.test(navigator.userAgent) || Boolean((window as unknown as { pi?: unknown }).pi);
}

export type AuthState = {
  user: PiUser | null;
  accessToken: string | null;
  sandbox: boolean;
  piBrowser: boolean;
  sdkReady: boolean;
  modeLabel: string;
};

const DEMO_USER: PiUser = {
  uid: "sandbox-judge-001",
  username: "judge_demo",
};

export function usePi() {
  const [auth, setAuth] = useState<AuthState>({
    user: null,
    accessToken: null,
    sandbox: true,
    piBrowser: false,
    sdkReady: false,
    modeLabel: "Sandbox Demo Mode",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const piBrowser = detectPiBrowser();
      try {
        await loadSdk();
        const forceSandbox = !piBrowser || process.env.NEXT_PUBLIC_PI_SANDBOX === "true";
        if (window.Pi) {
          window.Pi.init({ version: "2.0", sandbox: forceSandbox });
        }
        const me = await fetch("/api/me").then((r) => r.json());
        if (!cancelled) {
          setAuth((a) => ({
            ...a,
            sdkReady: Boolean(window.Pi),
            piBrowser,
            sandbox: forceSandbox || me.sandbox,
            modeLabel:
              forceSandbox || me.sandbox
                ? "Sandbox Demo Mode"
                : "Live Pi Platform",
          }));
        }
      } catch (e) {
        if (!cancelled) {
          setAuth((a) => ({
            ...a,
            sdkReady: false,
            piBrowser,
            sandbox: true,
            modeLabel: "Sandbox Demo Mode",
          }));
          setError(e instanceof Error ? e.message : "SDK init failed");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const onIncompletePaymentFound = useCallback(async (payment: PiPaymentDTO) => {
    try {
      await fetch("/api/pi/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentId: payment.identifier,
          txid: "incomplete-recovery",
          gigId: (payment.metadata as { gigId?: string })?.gigId,
        }),
      });
    } catch {
      /* ignore recovery errors in demo */
    }
  }, []);

  const authenticate = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      if (auth.sandbox || !window.Pi || !auth.piBrowser) {
        const res = await fetch("/api/me", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            uid: DEMO_USER.uid,
            username: DEMO_USER.username,
          }),
        });
        const data = await res.json();
        setAuth((a) => ({
          ...a,
          user: data.user || DEMO_USER,
          accessToken: "sandbox-token",
          sandbox: true,
          modeLabel: "Sandbox Demo Mode",
        }));
        return data.user as PiUser;
      }

      const result: PiAuthResult = await window.Pi.authenticate(
        ["username", "payments"],
        onIncompletePaymentFound,
      );
      await fetch("/api/me", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accessToken: result.accessToken,
          uid: result.user.uid,
          username: result.user.username,
        }),
      });
      setAuth((a) => ({
        ...a,
        user: result.user,
        accessToken: result.accessToken,
        sandbox: false,
        modeLabel: "Live Pi Platform",
      }));
      return result.user;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Auth failed");
      throw e;
    } finally {
      setBusy(false);
    }
  }, [auth.sandbox, auth.piBrowser, onIncompletePaymentFound]);

  const createPayment = useCallback(
    async (opts: {
      amount: number;
      memo: string;
      gigId: string;
      onDone?: () => void;
    }) => {
      setBusy(true);
      setError(null);
      try {
        if (auth.sandbox || !window.Pi || !auth.piBrowser) {
          const paymentId = `sandbox-${Date.now().toString(36)}`;
          const approve = await fetch("/api/pi/approve", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ paymentId, gigId: opts.gigId }),
          }).then((r) => r.json());
          if (!approve.ok && approve.error) throw new Error(approve.error);

          const complete = await fetch("/api/pi/complete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              paymentId,
              txid: `sandbox-tx-${Date.now().toString(36)}`,
              gigId: opts.gigId,
            }),
          }).then((r) => r.json());
          if (!complete.ok && complete.error) throw new Error(complete.error);
          opts.onDone?.();
          return { paymentId, sandbox: true };
        }

        return await new Promise<{ paymentId: string; sandbox: boolean }>((resolve, reject) => {
          window.Pi!.createPayment(
            {
              amount: opts.amount,
              memo: opts.memo,
              metadata: { gigId: opts.gigId },
            },
            {
              onReadyForServerApproval: async (paymentId) => {
                const res = await fetch("/api/pi/approve", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ paymentId, gigId: opts.gigId }),
                });
                if (!res.ok) {
                  const err = await res.json().catch(() => ({}));
                  reject(new Error(err.error || "Approval failed"));
                }
              },
              onReadyForServerCompletion: async (paymentId, txid) => {
                const res = await fetch("/api/pi/complete", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ paymentId, txid, gigId: opts.gigId }),
                });
                if (!res.ok) {
                  const err = await res.json().catch(() => ({}));
                  reject(new Error(err.error || "Completion failed"));
                  return;
                }
                opts.onDone?.();
                resolve({ paymentId, sandbox: false });
              },
              onCancel: () => reject(new Error("Payment cancelled")),
              onError: (err) => reject(err),
            },
          );
        });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Payment failed");
        throw e;
      } finally {
        setBusy(false);
      }
    },
    [auth.sandbox, auth.piBrowser],
  );

  return { auth, busy, error, authenticate, createPayment, setError };
}
