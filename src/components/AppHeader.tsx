"use client";

import { usePiContext } from "./Providers";

export function AppHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const { auth, authenticate, busy } = usePiContext();
  return (
    <header className="px-4 pt-5 pb-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="pg-chip-gold pg-chip">π PiGigs</span>
            <span className="pg-badge" style={{ background: "#ede9fe", color: "#5b21b6" }}>
              {auth.modeLabel}
            </span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-ink">{title}</h1>
          {subtitle ? (
            <p className="text-sm text-muted mt-1 leading-relaxed">{subtitle}</p>
          ) : null}
        </div>
        <button
          className="pg-btn pg-btn-primary text-sm shrink-0"
          onClick={() => authenticate()}
          disabled={busy}
        >
          {auth.user ? `@${auth.user.username}` : "Sign in with Pi"}
        </button>
      </div>
    </header>
  );
}
