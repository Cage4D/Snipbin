import Link from "next/link";
import type { ReactNode } from "react";
import { pluralize, type PasteSummary } from "@snipbin/shared";
import { DemoBadge } from "./pill";

const SHOWN = 4;

export function DemoStrip({ items }: { items: PasteSummary[] }) {
  if (items.length === 0) return null;
  return (
    <Strip>
      {items.slice(0, SHOWN).map(({ id, title, removedCount }) => (
        <li key={id}>
          <Link href={`/p/${id}`}>
            <b>{title}</b>
            <span className="sb-demos__meta">
              <DemoBadge />
              <span>{removedCount > 0 ? `${pluralize(removedCount, "secret")} removed` : "No secrets found"}</span>
            </span>
          </Link>
        </li>
      ))}
    </Strip>
  );
}

export function DemoStripSkeleton() {
  return (
    <Strip isLoading>
      {Array.from({ length: SHOWN }, (_, i) => (
        <li key={i} className="app-demo-skeleton" aria-hidden="true">
          <div className="sb-demos__skel" />
          <div className="sb-demos__skel" />
        </li>
      ))}
    </Strip>
  );
}

function Strip({ children, isLoading }: { children: ReactNode; isLoading?: boolean }) {
  return (
    <section className="app-demos" aria-labelledby="demos-title" aria-busy={isLoading} data-follow="hero">
      <div className="sb-demos">
        <div className="sb-demos__lab">
          <h2 id="demos-title">Recent demo pastes</h2>
          <span>Open one to see a cleaned log</span>
        </div>
        <ul>{children}</ul>
      </div>
    </section>
  );
}
