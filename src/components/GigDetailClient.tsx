"use client";

import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { usePiContext } from "@/components/Providers";
import type { Gig } from "@/lib/types";

export function GigDetailClient({ id }: { id: string }) {
  const { auth, authenticate, busy } = usePiContext();
  const [gig, setGig] = useState<Gig | null>(null);
  const [proofUrl, setProofUrl] = useState("");
  const [proofNote, setProofNote] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [shareMsg, setShareMsg] = useState<string | null>(null);

  async function reload() {
    const res = await fetch(`/api/gigs/${id}`);
    const data = await res.json();
    setGig(data.gig || null);
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function claim() {
    let user = auth.user;
    if (!user) user = await authenticate();
    const res = await fetch(`/api/gigs/${id}/claim`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ solverUid: user.uid, solverUsername: user.username }),
    });
    const data = await res.json();
    if (!res.ok) setMsg(data.error);
    else {
      setGig(data.gig);
      setMsg("Claimed! Submit proof when done.");
    }
  }

  async function submitProof() {
    let user = auth.user;
    if (!user) user = await authenticate();
    const res = await fetch(`/api/gigs/${id}/proof`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        solverUid: user.uid,
        proofUrl,
        proofNote,
      }),
    });
    const data = await res.json();
    if (!res.ok) setMsg(data.error);
    else {
      setGig(data.gig);
      setMsg("Proof submitted — waiting for poster review.");
    }
  }

  async function release() {
    let user = auth.user;
    if (!user) user = await authenticate();
    const res = await fetch(`/api/gigs/${id}/release`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        posterUid: user.uid,
        payoutPaymentId: `sandbox-payout-${Date.now().toString(36)}`,
      }),
    });
    const data = await res.json();
    if (!res.ok) setMsg(data.error);
    else {
      setGig(data.gig);
      setMsg("π payout released. Solver reputation updated!");
    }
  }

  async function share() {
    if (!gig) return;
    const url = `${window.location.origin}/gigs/${gig.shareSlug}`;
    try {
      await navigator.clipboard.writeText(url);
      setShareMsg("Shareable gig link copied!");
    } catch {
      setShareMsg(url);
    }
  }

  if (!gig) {
    return (
      <>
        <AppHeader title="Gig" />
        <div className="px-4"><div className="pg-card p-6 text-muted">Loading…</div></div>
      </>
    );
  }

  return (
    <>
      <AppHeader title={gig.title} subtitle={`${gig.category} · ${gig.rewardPi}π · ${gig.status}`} />
      <section className="px-4 space-y-3 pb-8">
        <div className="pg-card p-4 space-y-3">
          <p className="text-sm leading-relaxed">{gig.description}</p>
          <div className="flex flex-wrap gap-2 text-xs font-semibold text-muted">
            <span>Poster @{gig.posterUsername}</span>
            {gig.solverUsername ? <span>· Solver @{gig.solverUsername}</span> : null}
            <span>· {gig.turnaroundHours}h</span>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-muted mb-2">
              Verification checklist
            </p>
            <ul className="space-y-2">
              {gig.checklist.map((c) => (
                <li key={c.id} className="flex items-center gap-2 text-sm">
                  <span className="text-violet">{c.required ? "☑" : "☐"}</span>
                  {c.label}
                </li>
              ))}
            </ul>
          </div>
          {gig.proofNote || gig.proofUrl ? (
            <div className="rounded-2xl bg-violet-soft p-3">
              <p className="text-xs font-bold uppercase text-violet mb-1">Submitted proof</p>
              {gig.proofUrl ? (
                <a className="text-sm font-semibold text-violet underline break-all" href={gig.proofUrl} target="_blank" rel="noreferrer">
                  {gig.proofUrl}
                </a>
              ) : null}
              {gig.proofNote ? <p className="text-sm mt-1">{gig.proofNote}</p> : null}
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          <button className="pg-btn pg-btn-ghost" onClick={share}>
            Share gig link
          </button>
          {gig.status === "funded" ? (
            <button className="pg-btn pg-btn-primary" disabled={busy} onClick={claim}>
              Claim gig
            </button>
          ) : null}
          {gig.status === "submitted" ? (
            <button className="pg-btn pg-btn-gold" disabled={busy} onClick={release}>
              Release π payout
            </button>
          ) : null}
        </div>

        {gig.status === "claimed" && auth.user?.uid === gig.solverUid ? (
          <div className="pg-card p-4 space-y-3">
            <p className="font-extrabold">Submit proof</p>
            <input
              className="pg-input"
              placeholder="Proof URL"
              value={proofUrl}
              onChange={(e) => setProofUrl(e.target.value)}
            />
            <textarea
              className="pg-textarea min-h-24"
              placeholder="What you delivered…"
              value={proofNote}
              onChange={(e) => setProofNote(e.target.value)}
            />
            <button className="pg-btn pg-btn-primary w-full" onClick={submitProof}>
              Submit proof
            </button>
          </div>
        ) : null}

        {msg ? <p className="text-sm font-semibold text-violet">{msg}</p> : null}
        {shareMsg ? <p className="text-sm font-semibold text-muted break-all">{shareMsg}</p> : null}
      </section>
    </>
  );
}
