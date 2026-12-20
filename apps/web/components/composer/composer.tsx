"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { marker, MANUAL_RULE, type Finding } from "@snipbin/redact";
import {
  BINARY_PROBLEM,
  CreatePasteResult,
  ExpiresIn,
  formatBytes,
  isBinary,
  MAX_CONTENT_BYTES,
  MAX_TITLE_LENGTH,
  pluralize,
  tooLargeProblem,
  toOneLine,
  type CreatePasteInput,
} from "@snipbin/shared";
import { Button } from "@/components/ui/button";
import { RemovalPreview } from "@/components/ui/removal-preview";
import { apiFetch, type ApiRequestError } from "@/lib/api";
import { rememberDeleteToken } from "@/lib/delete-token";
import { applyTyping, removeSelection, replaceRange, shiftFindings, toEditorText, type Edit, type EditorText } from "@/lib/editor-model";
import { buildSampleLog, SAMPLE_TITLE } from "@/lib/sample-log";
import { useLogCheck } from "@/lib/use-log-check";
import { LogEditor, MAX_EDITABLE_LINES, type LogEditorHandle } from "./log-editor";

const EXPIRY_LABELS: Record<ExpiresIn, string> = { "1h": "1 hour", "1d": "1 day", "7d": "7 days" };
const TRIM_TIP = "Tip: share the end of the log, that’s where errors are.";
/** Reading more than this would exhaust the memory of a small laptop. */
const MAX_FILE_BYTES = 100_000_000;

/** A problem with something that was not put in the editor, so the editor still holds the old text. */
interface Refused {
  message: string;
  oversized?: Blob;
}

export function Composer({ startWithSample }: { startWithSample: boolean }) {
  const router = useRouter();
  const editor = useRef<LogEditorHandle>(null);
  const filePicker = useRef<HTMLInputElement>(null);
  const [log, setLog] = useState<EditorText>(() => toEditorText(""));
  const [title, setTitle] = useState("");
  const [expiresIn, setExpiresIn] = useState<ExpiresIn>("1d");
  const [highlights, setHighlights] = useState<Finding[]>([]);
  const [hasSelection, setHasSelection] = useState(false);
  const [refused, setRefused] = useState<Refused | null>(null);
  const [isTrimming, setIsTrimming] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const cleanTitle = toOneLine(title);
  const { result, failed, trim } = useLogCheck(log.source, cleanTitle);
  const isEmpty = log.source === "";
  const lineCount = useMemo(() => countLines(log.plain), [log.plain]);
  const byteSize = useMemo(() => new Blob([log.source]).size, [log.source]);

  useEffect(() => {
    if (startWithSample) loadSample();
  }, [startWithSample]);

  useEffect(() => {
    if (result) setHighlights(result.findings);
  }, [result]);

  function loadSample() {
    setLog(toEditorText(buildSampleLog()));
    setTitle(SAMPLE_TITLE);
    setRefused(null);
    setSubmitError(null);
  }

  function clear() {
    setLog(toEditorText(""));
    setHighlights([]);
    setRefused(null);
    setSubmitError(null);
  }

  function update(edit: Edit) {
    setLog(edit.text);
    setHighlights((current) => shiftFindings(current, edit));
    setRefused(null);
    setSubmitError(null);
  }

  /** Checks text from a paste or a file before it goes in, because a huge one would freeze the page. */
  function insert(raw: string, start: number, end: number) {
    const bytes = new Blob([raw]).size;
    if (bytes > MAX_CONTENT_BYTES) return setRefused({ message: tooLargeMessage(bytes), oversized: new Blob([raw]) });
    if (isBinary(raw)) return setRefused({ message: BINARY_PROBLEM.message });
    update(replaceRange(log, start, end, raw));
  }

  async function openFile(file: File) {
    if (file.size > MAX_FILE_BYTES) return setRefused({ message: tooLargeProblem(file.size).message });
    // The start of a file is enough to tell whether it is text.
    if (isBinary(await file.slice(0, 64_000).text())) return setRefused({ message: BINARY_PROBLEM.message });
    if (file.size > MAX_CONTENT_BYTES) return setRefused({ message: tooLargeMessage(file.size), oversized: file });
    insert(await file.text(), 0, log.plain.length);
    if (title === "") setTitle(file.name.slice(0, MAX_TITLE_LENGTH));
  }

  async function keepLastMegabyte(oversized: Blob) {
    setIsTrimming(true);
    const text = await trim(oversized);
    setLog(toEditorText(text));
    setHighlights([]);
    setRefused(null);
    setIsTrimming(false);
  }

  function removeSelected() {
    const { start, end } = editor.current!.selection();
    if (start === end) return;
    setLog(removeSelection(log, start, end, marker(MANUAL_RULE.id)));
    setHighlights([]);
    setHasSelection(false);
  }

  // The cleaned log is what counts. A marker can be longer than the secret it replaces.
  const sizeProblem =
    result?.problem?.code === "TOO_LARGE"
      ? `${byteSize <= MAX_CONTENT_BYTES ? "With its secrets replaced by markers, this" : "This"}${result.problem.message.slice("This".length)} ${TRIM_TIP}`
      : null;
  const problem = refused?.message ?? sizeProblem ?? result?.problem?.message ?? null;
  const oversized = refused?.oversized ?? (sizeProblem ? new Blob([log.source]) : null);
  const canCreate = result !== null && problem === null && !isSubmitting;

  async function create(event?: FormEvent) {
    event?.preventDefault();
    if (!canCreate) return;
    setIsSubmitting(true);
    setSubmitError(null);
    const input: CreatePasteInput = {
      content: result.cleanText,
      title: result.cleanTitle.slice(0, MAX_TITLE_LENGTH) || undefined,
      source: "WEB",
      clientVersion: "web",
      expiresIn,
      redactions: result.summary,
    };
    try {
      const { id, deleteToken } = await apiFetch("/api/pastes", CreatePasteResult, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      rememberDeleteToken(id, deleteToken);
      router.push(`/p/${id}?created=1`); // stays "Creating link…" until the new page takes over
    } catch (error) {
      setSubmitError((error as ApiRequestError).message);
      setIsSubmitting(false);
    }
  }

  const hint = isEmpty ? "Paste a log first" : problem ? "Fix the problem above first" : result ? "" : "Checking for secrets…";
  return (
    <form
      className="composer"
      onSubmit={create}
      onKeyDown={(event) => {
        if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) void create(event);
      }}
    >
      <div className="composer__title">
        <h1 className="t-heading-32">New paste</h1>
        <label className="composer__field">
          <span>Title <span className="composer__optional">(optional)</span></span>
          <input
            className="sb-input"
            value={title}
            maxLength={MAX_TITLE_LENGTH}
            placeholder="e.g. jest: 3 failing tests"
            readOnly={isSubmitting}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
      </div>

      <div className="composer__body">
        <div className="sb-log composer__editor">
          <div className="sb-log__bar">
            <label htmlFor="log">Log</label>
            <span id="log-size">
              {pluralize(lineCount, "line")}, {formatBytes(byteSize)} of 1 MB
            </span>
          </div>
          <div className="composer__canvas">
            <LogEditor
              ref={editor}
              value={log}
              highlights={highlights}
              readOnly={isSubmitting || isTrimming}
              onType={(plain) => update(applyTyping(log, plain))}
              onInsert={insert}
              onFileDrop={openFile}
              onSelectionChange={setHasSelection}
            />
            {isEmpty && !refused && (
              <div className="composer__empty">
                <Button size="sm" onClick={loadSample}>Load sample failing log</Button>
                <Button size="sm" onClick={() => filePicker.current?.click()}>Open a file</Button>
              </div>
            )}
          </div>
          <input
            ref={filePicker}
            type="file"
            accept=".log,.txt,text/plain"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void openFile(file);
              event.target.value = ""; // so choosing the same file again still counts as a change
            }}
          />
        </div>
        <aside className="composer__side" aria-label="Secrets that will be removed" data-lenis-prevent>
          <RemovalPreview
            state={isEmpty ? "empty" : result ? "done" : "checking"}
            summary={result?.summary ?? []}
            onJumpTo={(ruleId) => {
              const finding = highlights.find((item) => item.ruleId === ruleId);
              if (finding) editor.current?.scrollTo(finding);
            }}
          />
          {!isEmpty && (
            <div className="composer__manual">
              <p className="sb-small">Missed something? Select it in the log.</p>
              <Button
                size="sm"
                disabled={!hasSelection || isSubmitting}
                onMouseDown={(event) => event.preventDefault()} // a press would drop the selection first
                onClick={removeSelected}
              >
                Remove this too
              </Button>
              {lineCount >= MAX_EDITABLE_LINES && (
                <>
                  <p className="sb-small">This log is too long to type in. Selecting and removing still works.</p>
                  <Button size="sm" disabled={isSubmitting} onClick={clear}>Start over</Button>
                </>
              )}
            </div>
          )}
        </aside>
      </div>

      {(problem || submitError || failed) && (
        <div className="composer__alert" role="alert">
          <span>
            {problem ?? submitError ?? "The secret check couldn't start, so nothing can be sent. Reload the page to try again."}
          </span>
          {oversized && (
            <Button size="sm" disabled={isTrimming} onClick={() => keepLastMegabyte(oversized)}>
              {isTrimming ? "Keeping the last 1 MB…" : "Keep the last 1 MB"}
            </Button>
          )}
        </div>
      )}

      <div className="composer__foot">
        <label className="composer__expiry">
          Link expires in
          <select className="sb-select" value={expiresIn} disabled={isSubmitting} onChange={(event) => setExpiresIn(ExpiresIn.parse(event.target.value))}>
            {ExpiresIn.options.map((value) => <option key={value} value={value}>{EXPIRY_LABELS[value]}</option>)}
          </select>
        </label>
        <div className="composer__submit">
          <span className="sb-small" id="create-hint">{hint}</span>
          <Button type="submit" variant="primary" disabled={!canCreate} aria-describedby="create-hint">
            {isSubmitting && <span className="composer__spinner" aria-hidden="true" />}
            {isSubmitting ? "Creating link…" : "Create link"}
          </Button>
        </div>
      </div>
    </form>
  );
}

function tooLargeMessage(bytes: number): string {
  return `${tooLargeProblem(bytes).message} ${TRIM_TIP}`;
}

function countLines(text: string): number {
  if (text === "") return 0;
  return text.split("\n").length - (text.endsWith("\n") ? 1 : 0);
}
