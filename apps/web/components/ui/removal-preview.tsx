"use client";

import type { RedactionSummary } from "@snipbin/shared";
import { pluralize } from "@snipbin/shared";
import { Pill } from "./pill";

interface RemovalPreviewProps {
  state: "empty" | "checking" | "done";
  summary: RedactionSummary[];
  onJumpTo?: (ruleId: string) => void;
}

/** Lists, by kind, what will be removed before anything is sent. */
export function RemovalPreview({ state, summary, onJumpTo }: RemovalPreviewProps) {
  const total = summary.reduce((sum, item) => sum + item.count, 0);
  return (
    <div className="sb-found" aria-live="polite">
      {state === "empty" && <p className="sb-found__none sb-small">Secrets found in your log will be listed here.</p>}
      {state === "checking" && <p className="sb-found__title">Checking for secrets…</p>}
      {state === "done" && total === 0 && (
        <p className="sb-found__title">No secrets found. Check anything private before sharing.</p>
      )}
      {state === "done" && total > 0 && (
        <>
          <p className="sb-found__title">
            {pluralize(total, "secret")} will be removed before anything leaves your browser
          </p>
          {summary.map(({ ruleId, label, count }) => (
            <button key={ruleId} className="sb-found__row" type="button" onClick={() => onJumpTo?.(ruleId)}>
              <span>{label}<span className="sr-only">, show in the log</span></span>
              <Pill tone="found">×{count}</Pill>
            </button>
          ))}
        </>
      )}
    </div>
  );
}
