"use client";

import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type DragEvent, type Ref } from "react";
import type { Finding } from "@snipbin/redact";
import { parseLines, type Segment } from "@/lib/ansi";
import type { EditorText } from "@/lib/editor-model";

export interface LogEditorHandle {
  scrollTo: (finding: Finding) => void;
  selection: () => { start: number; end: number };
}

interface LogEditorProps {
  ref?: Ref<LogEditorHandle>;
  value: EditorText;
  highlights: Finding[];
  readOnly: boolean;
  onType: (plain: string) => void;
  /** Called for pasted or dropped text that the browser's own paste would spoil. */
  onInsert: (raw: string, start: number, end: number) => void;
  onFileDrop: (file: File) => void;
  onSelectionChange: (hasSelection: boolean) => void;
}

/**
 * Chromium needs over 15 seconds to put 30,000 lines in a text box, and the time grows faster than
 * the log does. Longer logs are shown without one: they can be read and cleaned, but not typed in.
 */
export const MAX_EDITABLE_LINES = 4000;

const EXTRA_LINES = 20;
const MARKER = /\[REDACTED:[a-z-]+\]/g;

/**
 * A normal text box with a painted copy of the text behind it. The text box's own letters are
 * transparent: the copy shows the colours and highlights, and only for the lines on screen.
 */
export function LogEditor({ ref, value, highlights, readOnly, onType, onInsert, onFileDrop, onSelectionChange }: LogEditorProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const painted = useRef<HTMLPreElement>(null);
  const caret = useRef<number | null>(null);
  const [view, setView] = useState({ top: 0, height: 800, lineHeight: 22 });
  const [isDragging, setIsDragging] = useState(false);

  const lines = useMemo(() => parseLines(value.source, { markers: false }), [value.source]);
  const isEditable = lines.length <= MAX_EDITABLE_LINES;
  const columns = useMemo(() => widestLine(value.plain), [value.plain]);

  useLayoutEffect(() => {
    const element = scroller.current!;
    const measure = () =>
      setView({
        top: element.scrollTop,
        height: element.clientHeight,
        lineHeight: parseFloat(getComputedStyle(painted.current!).lineHeight),
      });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    element.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", measure);
    };
  }, []);

  useLayoutEffect(() => {
    // Text we inserted ourselves leaves the cursor at the end of the log. Put it after the insertion.
    if (caret.current === null) return;
    input.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [value]);

  useImperativeHandle(ref, () => ({
    scrollTo(finding) {
      const line = value.source.slice(0, finding.start).split("\n").length - 1;
      scroller.current?.scrollTo({ top: Math.max(0, line * view.lineHeight - view.height / 3), left: 0 });
    },
    selection() {
      if (input.current) return { start: input.current.selectionStart, end: input.current.selectionEnd };
      return paintedSelection(painted.current!, value.plain) ?? { start: 0, end: 0 };
    },
  }), [value, view]);

  useEffect(() => {
    if (isEditable) return;
    const report = () => onSelectionChange(paintedSelection(painted.current!, value.plain) !== null);
    document.addEventListener("selectionchange", report);
    return () => document.removeEventListener("selectionchange", report);
  }, [isEditable, onSelectionChange, value.plain]);

  const first = Math.max(0, Math.floor(view.top / view.lineHeight) - EXTRA_LINES);
  const last = Math.min(lines.length, Math.ceil((view.top + view.height) / view.lineHeight) + EXTRA_LINES);

  function insert(raw: string) {
    if (!input.current) return;
    const { selectionStart, selectionEnd } = input.current;
    onInsert(raw, selectionStart, selectionEnd);
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    setIsDragging(false);
    if (readOnly) return;
    const file = event.dataTransfer.files[0];
    if (file) onFileDrop(file);
    else insert(event.dataTransfer.getData("text/plain"));
  }

  return (
    <div
      className="editor"
      data-dragging={isDragging || undefined}
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={drop}
    >
      <div
        className="editor__scroll"
        ref={scroller}
        data-lenis-prevent
        {...(!isEditable && { role: "region", "aria-label": "Log", tabIndex: 0 })}
      >
        <div className="editor__page" style={{ "--lines": lines.length, "--columns": columns } as React.CSSProperties}>
          <pre
            className="editor__paint"
            ref={painted}
            data-selectable={!isEditable || undefined}
            aria-hidden={isEditable}
            style={{ transform: `translateY(${first * view.lineHeight}px)` }}
          >
            {value.plain !== "" && lines.slice(first, last).map((line, i) => (
              <span className="editor__line" key={first + i} data-line={first + i}>
                <span className="editor__number" data-number={first + i + 1} />
                {paint(line, highlights)}
              </span>
            ))}
          </pre>
          {isEditable && <textarea
            ref={input}
            id="log"
            className="editor__input"
            value={value.plain}
            readOnly={readOnly}
            placeholder="Paste a log here, or drop a .log file"
            aria-describedby="log-size"
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            wrap="off"
            onChange={(event) => onType(event.target.value)}
            onSelect={(event) => {
              const { selectionStart, selectionEnd } = event.currentTarget;
              onSelectionChange(selectionStart !== selectionEnd);
            }}
            onPaste={(event) => {
              const raw = event.clipboardData.getData("text/plain");
              // Ordinary text is left to the browser, which keeps undo working.
              if (readOnly || (raw.length < 200_000 && !/[\u001b\r]/.test(raw))) return;
              event.preventDefault();
              caret.current = input.current!.selectionStart;
              insert(raw);
            }}
          />}
        </div>
      </div>
    </div>
  );
}

/** Where the mouse selection sits in the whole log, worked out from the painted lines it touches. */
function paintedSelection(paint: HTMLElement, plain: string): { start: number; end: number } | null {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;
  const range = selection.getRangeAt(0);
  if (!paint.contains(range.commonAncestorContainer)) return null;

  const positionOf = (node: Node, offset: number): number | null => {
    const line = (node instanceof Element ? node : node.parentElement)?.closest<HTMLElement>("[data-line]");
    if (!line) return null;
    const before = document.createRange();
    before.setStart(line, 0);
    before.setEnd(node, offset);
    let lineStart = 0;
    for (let i = 0; i < Number(line.dataset.line); i++) lineStart = plain.indexOf("\n", lineStart) + 1;
    return lineStart + before.toString().length;
  };
  const start = positionOf(range.startContainer, range.startOffset);
  const end = positionOf(range.endContainer, range.endOffset);
  return start !== null && end !== null && end > start ? { start, end } : null;
}

/** Splits one line's segments where highlights start and end. */
function paint(line: Segment[], highlights: Finding[]) {
  return line.map((segment, i) => {
    if (segment.kind !== "text") return null;
    const { text, start, className, color, background } = segment;
    const pieces = [];
    let at = 0;
    for (const { start: from, end: to } of highlightsIn(highlights, start, start + text.length)) {
      const [left, right] = [Math.max(0, from - start), Math.min(text.length, to - start)];
      pieces.push(...paintMarkers(text.slice(at, left), at));
      pieces.push(<mark className="sb-secret" key={`secret-${left}`}>{text.slice(left, right)}</mark>);
      at = right;
    }
    pieces.push(...paintMarkers(text.slice(at), at));
    return <span key={i} className={className} style={color || background ? { color, background } : undefined}>{pieces}</span>;
  });
}

/** Parts already removed by hand, or from a log that was cleaned before. */
function paintMarkers(text: string, key: number) {
  const pieces = [];
  let at = 0;
  for (const { index, 0: marker } of text.matchAll(MARKER)) {
    pieces.push(text.slice(at, index), <span className="editor__removed" key={`${key}-${index}`}>{marker}</span>);
    at = index + marker.length;
  }
  return [...pieces, text.slice(at)];
}

/** Findings are in order, so the first relevant one can be found by halving. */
function highlightsIn(highlights: Finding[], from: number, to: number): Finding[] {
  let low = 0;
  let high = highlights.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (highlights[middle]!.end <= from) low = middle + 1;
    else high = middle;
  }
  const found = [];
  for (let i = low; i < highlights.length && highlights[i]!.start < to; i++) found.push(highlights[i]!);
  return found;
}

/** In columns, counting tabs to the next stop and wide characters as two. */
function widestLine(text: string): number {
  let widest = 0;
  let column = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code === 10) column = 0;
    else if (code === 9) column += 8 - (column % 8);
    else column += code >= 0x1100 ? 2 : 1;
    if (column > widest) widest = column;
  }
  return widest;
}
