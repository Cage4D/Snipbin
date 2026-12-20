import { redact, splitMarkers, summarize, type Finding } from "@snipbin/redact";
import { findLogProblem, keepEnd, type LogProblem, type RedactionSummary } from "@snipbin/shared";
import { normalizeLog } from "./ansi";

/** Runs the checks away from the page, so a 1 MB log never freezes typing. */
export type WorkerRequest =
  | { kind: "check"; id: number; text: string; title: string }
  | { kind: "trim"; id: number; log: Blob };

export interface CheckResult {
  kind: "check";
  id: number;
  problem: LogProblem | null;
  /** Safe to send: every secret is already replaced by a marker. */
  cleanText: string;
  cleanTitle: string;
  findings: Finding[];
  summary: RedactionSummary[];
}
export interface TrimResult {
  kind: "trim";
  id: number;
  text: string;
}

self.onmessage = async ({ data }: MessageEvent<WorkerRequest>) => {
  if (data.kind === "trim") {
    // Clean first, then cut. Cutting first could leave half a key that no rule recognises.
    const { text } = redact(normalizeLog(await data.log.text()));
    self.postMessage({ kind: "trim", id: data.id, text: keepEnd(text).text } satisfies TrimResult);
    return;
  }
  const log = redact(data.text);
  const title = redact(data.title);
  // Counted from the cleaned text, so parts removed by hand or by an earlier trim are included.
  const markers = [...splitMarkers(log.text), ...splitMarkers(title.text)].filter((part) => typeof part !== "string");
  self.postMessage({
    kind: "check",
    id: data.id,
    problem: findLogProblem(log.text),
    cleanText: log.text,
    cleanTitle: title.text,
    findings: log.findings,
    summary: summarize(markers),
  } satisfies CheckResult);
};
