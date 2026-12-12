"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { usePiContext } from "@/components/Providers";
import { CATEGORIES, type GigCategory } from "@/lib/types";

export function PostClient() {
  const { auth, authenticate, createPayment, busy, error } = usePiContext();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<GigCategory>("Design");
  const [rewardPi, setRewardPi] = useState(5);
  const [turnaroundHours, setTurnaroundHours] = useState(24);
  const [checklistText, setChecklistText] = useState(
    "Deliverable uploaded\nMeets brief",
  );
  const [status, setStatus] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    let user = auth.user;
    if (!user) user = await authenticate();

    const checklist = checklistText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((label) => ({ label, required: true }));

    const res = await fetch("/api/gigs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        description,
        category,
        rewardPi,
        turnaroundHours,
        checklist,
        posterUid: user.uid,
        posterUsername: user.username,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatus(data.error || "Could not create gig");
      return;
    }

    setStatus("Gig created — opening Pi payment escrow…");
    await createPayment({
      amount: rewardPi,
      memo: `Fund gig: ${title}`,
      gigId: data.gig.id,
      onDone: () => {
        setStatus("Funded! Redirecting…");
        router.push(`/gigs/${data.gig.id}`);
      },
    });
  }

  return (
    <>
      <AppHeader
        title="Post a gig"
        subtitle="Fund in π up front. Solvers claim, deliver proof, you release payout."
      />
      <form onSubmit={onSubmit} className="px-4 space-y-3 pb-8">
        <div className="pg-card p-4 space-y-3">
          <label className="block text-xs font-bold uppercase tracking-wide text-muted">
            Title
            <input
              className="pg-input mt-1"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Design a WhatsApp status flyer"
            />
          </label>
          <label className="block text-xs font-bold uppercase tracking-wide text-muted">
            Description
            <textarea
              className="pg-textarea mt-1 min-h-28"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What success looks like…"
            />
          </label>
          <label className="block text-xs font-bold uppercase tracking-wide text-muted">
            Category
            <select
              className="pg-select mt-1"
              value={category}
              onChange={(e) => setCategory(e.target.value as GigCategory)}
            >
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-bold uppercase tracking-wide text-muted">
              Reward (π)
              <input
                className="pg-input mt-1"
                type="number"
                min={0.1}
                step={0.1}
                required
                value={rewardPi}
                onChange={(e) => setRewardPi(Number(e.target.value))}
              />
            </label>
            <label className="block text-xs font-bold uppercase tracking-wide text-muted">
              Turnaround (h)
              <input
                className="pg-input mt-1"
                type="number"
                min={1}
                required
                value={turnaroundHours}
                onChange={(e) => setTurnaroundHours(Number(e.target.value))}
              />
            </label>
          </div>
          <label className="block text-xs font-bold uppercase tracking-wide text-muted">
            Verification checklist (one per line)
            <textarea
              className="pg-textarea mt-1 min-h-24"
              value={checklistText}
              onChange={(e) => setChecklistText(e.target.value)}
            />
          </label>
        </div>
        <button className="pg-btn pg-btn-primary w-full" disabled={busy}>
          {busy ? "Working…" : "Create & fund with Pi"}
        </button>
        {status ? <p className="text-sm font-semibold text-violet">{status}</p> : null}
        {error ? <p className="text-sm font-semibold text-danger">{error}</p> : null}
      </form>
    </>
  );
}
