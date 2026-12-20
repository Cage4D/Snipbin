import type { PasteSummary, PasteView, Receipt, RedactionSummary } from "@snipbin/shared";
import type { Paste } from "../generated/prisma/client.js";

export function toReceipt(paste: Paste): Receipt {
  return {
    receivedBytes: paste.byteSize,
    sha256: paste.sha256,
    serverScanFindings: 0,
    rulesetVersion: paste.serverScanRulesetVersion,
    redactedOn: paste.source === "CLI" ? "your terminal" : "your browser",
    clientVersion: paste.clientVersion,
    reportedRedactions: paste.redactions as RedactionSummary[],
  };
}

export function toPasteView(paste: Paste): PasteView {
  return {
    id: paste.id,
    title: paste.title,
    content: paste.content,
    source: paste.source,
    byteSize: paste.byteSize,
    lineCount: paste.lineCount,
    views: paste.views,
    isDemo: paste.isDemo,
    createdAt: paste.createdAt.toISOString(),
    expiresAt: paste.expiresAt?.toISOString() ?? null,
    receipt: toReceipt(paste),
  };
}

type SummaryRow = Pick<Paste, "id" | "title" | "lineCount" | "createdAt" | "isDemo" | "redactions">;

export function toPasteSummary(paste: SummaryRow): PasteSummary {
  return {
    id: paste.id,
    title: paste.title,
    lineCount: paste.lineCount,
    createdAt: paste.createdAt.toISOString(),
    isDemo: paste.isDemo,
    removedCount: (paste.redactions as RedactionSummary[]).reduce((total, item) => total + item.count, 0),
  };
}
