"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { usePi } from "@/hooks/usePi";

type PiContextValue = ReturnType<typeof usePi>;

const PiContext = createContext<PiContextValue | null>(null);

export function PiProvider({ children }: { children: ReactNode }) {
  const value = usePi();
  const memo = useMemo(() => value, [value]);
  return <PiContext.Provider value={memo}>{children}</PiContext.Provider>;
}

export function usePiContext() {
  const ctx = useContext(PiContext);
  if (!ctx) throw new Error("usePiContext must be used within PiProvider");
  return ctx;
}
