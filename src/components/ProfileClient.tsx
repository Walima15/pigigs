"use client";

import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { usePiContext } from "@/components/Providers";
import { BADGE_LADDER } from "@/lib/types";

type User = {
  uid: string;
  username: string;
  completedGigs: number;
  reputation: number;
  badges: string[];
  streakDays: number;
  lastCheckIn?: string;
};

export function ProfileClient() {
  const { auth, authenticate } = usePiContext();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    if (!auth.user) return;
    fetch("/api/me", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uid: auth.user.uid, username: auth.user.username }),
    })
      .then((r) => r.json())
      .then((d) => setUser(d.user));
  }, [auth.user]);

  return (
    <>
      <AppHeader
        title="Your Pioneer profile"
        subtitle="Reputation, badges, and daily streak — built for Pi Next retention judging."
      />
      <section className="px-4 space-y-3 pb-8">
        {!auth.user ? (
          <div className="pg-card p-6 text-center">
            <p className="text-muted mb-3">Sign in to see your solver ladder.</p>
            <button className="pg-btn pg-btn-primary" onClick={() => authenticate()}>
              Sign in with Pi
            </button>
          </div>
        ) : (
          <>
            <div className="pg-card p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-violet">Pioneer</p>
              <h2 className="text-2xl font-black mt-1">@{user?.username || auth.user.username}</h2>
              <div className="grid grid-cols-3 gap-3 mt-4">
                <div className="rounded-2xl bg-violet-soft p-3 text-center">
                  <div className="text-xl font-black text-violet">{user?.completedGigs ?? 0}</div>
                  <div className="text-[11px] font-bold text-muted">Gigs done</div>
                </div>
                <div className="rounded-2xl bg-gold-soft p-3 text-center">
                  <div className="text-xl font-black text-amber-700">{user?.streakDays ?? 0}</div>
                  <div className="text-[11px] font-bold text-muted">Streak</div>
                </div>
                <div className="rounded-2xl bg-stone-100 p-3 text-center">
                  <div className="text-xl font-black">{user?.reputation ?? 60}</div>
                  <div className="text-[11px] font-bold text-muted">Rep</div>
                </div>
              </div>
            </div>
            <div className="pg-card p-5">
              <p className="font-extrabold mb-3">Badge ladder</p>
              <ul className="space-y-2">
                {BADGE_LADDER.map((b) => {
                  const earned = (user?.completedGigs || 0) >= b.min;
                  return (
                    <li
                      key={b.name}
                      className={`flex items-center justify-between rounded-2xl px-3 py-3 ${
                        earned ? "bg-violet-soft" : "bg-stone-50"
                      }`}
                    >
                      <span className="font-bold">
                        {b.emoji} {b.name}
                      </span>
                      <span className="text-xs font-semibold text-muted">
                        {earned ? "Earned" : `${b.min}+ gigs`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </>
        )}
      </section>
    </>
  );
}
