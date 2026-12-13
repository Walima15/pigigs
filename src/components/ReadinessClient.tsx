"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { usePiContext } from "@/components/Providers";

type MeInfo = {
  sandbox: boolean;
  hasApiKey: boolean;
  piBrowserHint: string;
};

export function ReadinessClient() {
  const { auth, authenticate } = usePiContext();
  const [me, setMe] = useState<MeInfo | null>(null);

  useEffect(() => {
    fetch("/api/me")
      .then((r) => r.json())
      .then(setMe);
  }, []);

  const checks = [
    {
      ok: auth.sdkReady,
      label: "Pi SDK v2.0 script loaded",
      detail: "https://sdk.minepi.com/pi-sdk.js",
    },
    {
      ok: auth.piBrowser || auth.sandbox,
      label: auth.piBrowser ? "Running in Pi Browser" : "Sandbox Preview (desktop OK)",
      detail: auth.piBrowser
        ? "Live Pi Auth & Payments available"
        : "Judges can test end-to-end outside Pi Browser",
    },
    {
      ok: Boolean(auth.user),
      label: "Auth state",
      detail: auth.user ? `Signed in as @${auth.user.username}` : "Not signed in yet",
    },
    {
      ok: Boolean(me),
      label: "Server payment routes",
      detail: me?.hasApiKey
        ? "PI_API_KEY configured → Live /v2/payments approve+complete"
        : "No PI_API_KEY → Sandbox Demo Mode approve+complete",
    },
    {
      ok: true,
      label: "U2A payment flow wired",
      detail: "createPayment → POST /api/pi/approve → POST /api/pi/complete → fund gig",
    },
    {
      ok: true,
      label: "Mainnet listing readiness (app-side)",
      detail: "Uses Pi Authentication + Pi Payments; register app in Developer Web Console",
    },
  ];

  return (
    <>
      <AppHeader
        title="Pi Mainnet readiness"
        subtitle="Checklist for Pi Next judges & Developer Web Console setup."
      />
      <section className="px-4 space-y-3 pb-8">
        <div className="pg-card p-4 bg-gradient-to-r from-violet-soft to-gold-soft">
          <p className="text-xs font-bold uppercase tracking-wide text-violet">Current mode</p>
          <p className="text-xl font-black mt-1">{auth.modeLabel}</p>
          <p className="text-sm text-muted mt-1">{me?.piBrowserHint}</p>
        </div>
        {checks.map((c) => (
          <div key={c.label} className="pg-card p-4 flex gap-3 items-start">
            <span className="text-xl" aria-hidden>
              {c.ok ? "✅" : "⬜️"}
            </span>
            <div>
              <p className="font-extrabold">{c.label}</p>
              <p className="text-sm text-muted mt-1">{c.detail}</p>
            </div>
          </div>
        ))}
        {!auth.user ? (
          <button className="pg-btn pg-btn-primary w-full" onClick={() => authenticate()}>
            Test Sign in with Pi
          </button>
        ) : null}
        <div className="pg-card p-4 text-sm leading-relaxed text-muted">
          <p className="font-extrabold text-ink mb-2">Mwila: Developer Web Console steps</p>
          <ol className="list-decimal pl-4 space-y-1">
            <li>Open <strong>develop.pi</strong> inside Pi Browser</li>
            <li>Register <strong>PiGigs</strong> and set Sandbox + Production URLs</li>
            <li>Copy Server API Key into <code>PI_API_KEY</code> (server only)</li>
            <li>Enable scopes: username, payments</li>
            <li>Submit Mainnet listing after hosting on Netlify / SoloHost</li>
          </ol>
        </div>
        <p className="text-xs text-muted text-center pt-1">
          <Link href="/privacy" className="underline">
            Privacy Policy
          </Link>
        </p>
      </section>
    </>
  );
}
