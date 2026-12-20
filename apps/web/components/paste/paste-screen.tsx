import { stripAnsi } from "@snipbin/redact";
import { formatBytes, ONE_LINER, pluralize, type PasteView } from "@snipbin/shared";
import { Chip } from "@/components/ui/chip";
import { DemoBadge } from "@/components/ui/pill";
import { Receipt } from "@/components/ui/receipt";
import { timeAgo, timeUntil } from "@/lib/time";
import { LogViewer } from "./log-viewer";
import { OneLinerCard } from "./one-liner-card";
import { PasteActions } from "./paste-actions";
import { SuccessBanner } from "./success-banner";

export function PasteScreen({ paste, justCreated }: { paste: PasteView; justCreated: boolean }) {
  const title = paste.title ?? "Untitled log";
  const removals = paste.receipt.reportedRedactions;
  return (
    <main className="app-wrap paste">
      {justCreated && <SuccessBanner pasteId={paste.id} />}
      <header className="paste-head">
        <div className="paste-head__text">
          <h1 className="t-heading-32">{title}{paste.isDemo && <> <DemoBadge /></>}</h1>
          <ul className="paste-meta" aria-label="Details">
            <li>{pluralize(paste.lineCount, "line")}</li>
            <li>{formatBytes(paste.byteSize)}</li>
            <li>Created {timeAgo(paste.createdAt)}</li>
            <li>{paste.expiresAt ? `Expires ${timeUntil(paste.expiresAt)}` : "Never expires"}</li>
          </ul>
        </div>
        <PasteActions pasteId={paste.id} title={title} plainText={stripAnsi(paste.content).plain} canDelete={!justCreated} />
      </header>
      {removals.length > 0 ? (
        <ul className="paste-removals" aria-label="Removed before upload">
          {removals.map(({ ruleId, label, count }) => (
            <li key={ruleId}><Chip ruleId={ruleId} label={label} count={count} /></li>
          ))}
        </ul>
      ) : (
        <p className="sb-small paste-removals">No secrets found</p>
      )}
      <LogViewer content={paste.content} />
      <div className="paste-proof">
        <Receipt receipt={paste.receipt} lineCount={paste.lineCount} />
        <OneLinerCard command={ONE_LINER} />
      </div>
    </main>
  );
}
