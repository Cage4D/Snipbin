import type { ReactNode } from "react";

/** A whole-page message: not found, expired, or something broke. */
export function PageMessage({ title, body, children }: { title: string; body?: ReactNode; children: ReactNode }) {
  return (
    <main className="app-message">
      <h1 className="t-display-48">{title}</h1>
      {body && <p className="t-lead">{body}</p>}
      <div className="app-actions">{children}</div>
    </main>
  );
}
