"use client";

import { useEffect, useState } from "react";
import { usePiContext } from "./Providers";

type User = {
  streakDays: number;
  completedGigs: number;
  badges: string[];
  reputation: number;
  lastCheckIn?: string;
};

export function StreakBanner() {
  const { auth, authenticate } = usePiContext();
  const [user, setUser] = useState<User | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!auth.user) return;
    fetch(`/api/streak?uid=${auth.user.uid}`)
      .then((r) => r.json())
      .then((d) => setUser(d.user));
  }, [auth.user]);

  async function checkIn() {
    let u = auth.user;
    if (!u) u = await authenticate();
    const res = await fetch("/api/streak", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uid: u.uid, username: u.username }),
    });
    const data = await res.json();
    setUser(data.user);
    setMsg(`🔥 Day ${data.user.streakDays} streak locked in!`);
  }

  return (
    <section className="px-4 mb-4">
      <div className="pg-card p-4 bg-gradient-to-br from-violet-soft to-white">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-violet">
              Daily Pioneer Check-In
            </p>
            <p className="text-lg font-black mt-1">
              {user ? `${user.streakDays}-day streak` : "Start your streak"}
            </p>
            <p className="text-xs text-muted mt-1">
              {user
                ? `${user.completedGigs} gigs · rep ${user.reputation} · ${user.badges.slice(-1)[0] || "Newcomer"}`
                : "Come back daily to climb the solver ladder"}
            </p>
          </div>
          <button className="pg-btn pg-btn-gold" onClick={checkIn}>
            Check in
          </button>
        </div>
        {msg ? <p className="text-sm font-semibold text-violet mt-3">{msg}</p> : null}
      </div>
    </section>
  );
}
