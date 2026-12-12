"use client";

import Link from "next/link";
import type { Gig } from "@/lib/types";

const statusTone: Record<string, string> = {
  open: "bg-amber-50 text-amber-700",
  funded: "bg-emerald-50 text-emerald-700",
  claimed: "bg-sky-50 text-sky-700",
  submitted: "bg-violet-soft text-violet",
  completed: "bg-stone-100 text-stone-600",
  cancelled: "bg-rose-50 text-rose-700",
};

export function GigCard({ gig }: { gig: Gig }) {
  return (
    <Link href={`/gigs/${gig.id}`} className="pg-card block p-4 hover:shadow-lg transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="pg-chip">{gig.category}</span>
            <span className={`pg-badge ${statusTone[gig.status] || ""}`}>
              {gig.status}
            </span>
          </div>
          <h3 className="text-base font-extrabold leading-snug">{gig.title}</h3>
          <p className="text-sm text-muted mt-1 line-clamp-2">{gig.description}</p>
        </div>
        <div className="text-right shrink-0">
          <div className="text-xl font-black text-violet">{gig.rewardPi}π</div>
          <div className="text-[11px] font-semibold text-muted mt-1">
            {gig.turnaroundHours}h turnaround
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between mt-3 text-xs text-muted">
        <span>by @{gig.posterUsername}</span>
        <span>{gig.checklist.length} checks</span>
      </div>
    </Link>
  );
}
