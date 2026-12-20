import type { ReactNode } from "react";

/** Coral: a secret is here. Green: clean after the server checked. Never decoration. */
export function Pill({ tone, children }: { tone: "found" | "found-paper" | "clean" | "clean-paper"; children: ReactNode }) {
  return <span className={`sb-pill sb-pill--${tone}`}>{children}</span>;
}

export function DemoBadge() {
  return <span className="sb-badge">Demo</span>;
}
