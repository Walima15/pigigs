"use client";

import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { StreakBanner } from "@/components/StreakBanner";
import { GigCard } from "@/components/GigCard";
import { CATEGORIES, type Gig, type GigCategory } from "@/lib/types";

export function BrowseClient() {
  const [gigs, setGigs] = useState<Gig[]>([]);
  const [category, setCategory] = useState<GigCategory | "All">("All");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => {
      setLoading(true);
      const params = new URLSearchParams();
      if (category !== "All") params.set("category", category);
      if (q) params.set("q", q);
      fetch(`/api/gigs?${params}`)
        .then((r) => r.json())
        .then((d) => setGigs(d.gigs || []))
        .finally(() => setLoading(false));
    }, 150);
    return () => clearTimeout(t);
  }, [category, q]);

  return (
    <>
      <AppHeader
        title="Earn π today"
        subtitle="Micro-tasks & local services paid in Pi — built for daily Pioneer utility."
      />
      <StreakBanner />
      <section className="px-4 mb-3">
        <input
          className="pg-input mb-3"
          placeholder="Search gigs…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="flex gap-2 overflow-x-auto pb-1">
          {(["All", ...CATEGORIES] as const).map((c) => (
            <button
              key={c}
              className={`pg-btn text-xs whitespace-nowrap ${
                category === c ? "pg-btn-primary" : "pg-btn-ghost"
              }`}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>
      </section>
      <section className="px-4 space-y-3 pb-6">
        {loading ? (
          <div className="pg-card p-6 text-center text-muted">Loading gigs…</div>
        ) : gigs.length === 0 ? (
          <div className="pg-card p-6 text-center text-muted">No gigs match that filter.</div>
        ) : (
          gigs.map((g) => <GigCard key={g.id} gig={g} />)
        )}
      </section>
    </>
  );
}
