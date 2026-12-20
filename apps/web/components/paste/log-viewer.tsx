"use client";

import { memo, useEffect, useMemo, useState } from "react";
import { pluralize } from "@snipbin/shared";
import { Button } from "@/components/ui/button";
import { LogLine } from "@/components/ui/log-panel";
import { parseLog, type Line } from "@/lib/ansi";

/** More lines than this at once makes slow phones stall, so the rest waits for a click. */
const FIRST_LINES = 4000;
/** Lines are grouped so the browser can skip laying out the groups that are off screen. */
const GROUP_SIZE = 200;

export function LogViewer({ content }: { content: string }) {
  const lines = useMemo(() => parseLog(content), [content]);
  const [showAll, setShowAll] = useState(lines.length <= FIRST_LINES);
  // Until someone chooses, CSS wraps long lines on phones and not on wider screens.
  const [wrap, setWrap] = useState<boolean | null>(null);
  const [marked, setMarked] = useState<number | null>(null);

  useEffect(() => {
    const readHash = () => {
      const line = Number(/^#L(\d{1,7})$/.exec(location.hash)?.[1]);
      const isLine = line >= 1 && line <= lines.length;
      setMarked(isLine ? line : null);
      if (isLine && line > FIRST_LINES) setShowAll(true);
    };
    readHash();
    window.addEventListener("hashchange", readHash);
    return () => window.removeEventListener("hashchange", readHash);
  }, [lines.length]);

  useEffect(() => {
    if (marked) document.getElementById(`L${marked}`)?.scrollIntoView({ block: "center" });
  }, [marked, showAll]);

  const groups = useMemo(() => {
    const shown = showAll ? lines : lines.slice(0, FIRST_LINES);
    return Array.from({ length: Math.ceil(shown.length / GROUP_SIZE) }, (_, i) =>
      shown.slice(i * GROUP_SIZE, (i + 1) * GROUP_SIZE),
    );
  }, [lines, showAll]);

  function toggleWrap() {
    setWrap((current) => !(current ?? window.matchMedia("(max-width: 640px)").matches));
  }

  return (
    <section className="sb-log paste-log" aria-labelledby="log-title">
      <div className="sb-log__bar">
        <h2 id="log-title">Log</h2>
        <Button size="sm" variant="text" aria-pressed={wrap ?? undefined} onClick={toggleWrap}>Wrap lines</Button>
      </div>
      <div
        className="paste-log__scroll"
        data-wrap={wrap === null ? "auto" : wrap ? "on" : "off"}
        data-lenis-prevent
        tabIndex={0}
        role="region"
        aria-labelledby="log-title"
      >
        <pre className="sb-log__body" style={{ "--digits": String(lines.length).length } as React.CSSProperties}>
          {groups.map((group, i) => (
            <LineGroup key={i} lines={group} firstLine={i * GROUP_SIZE + 1} marked={markedIn(marked, i)} />
          ))}
        </pre>
      </div>
      {!showAll && (
        <div className="sb-log__foot">
          <span>Showing the first {FIRST_LINES.toLocaleString("en-US")} of {pluralize(lines.length, "line")}</span>
          <Button size="sm" onClick={() => setShowAll(true)}>Show all lines</Button>
        </div>
      )}
    </section>
  );
}

/** Only the group holding the marked line gets its number, so marking one line redraws one group. */
function markedIn(marked: number | null, group: number): number | null {
  return marked !== null && Math.floor((marked - 1) / GROUP_SIZE) === group ? marked : null;
}

interface LineGroupProps {
  lines: Line[];
  firstLine: number;
  marked: number | null;
}

const LineGroup = memo(function LineGroup({ lines, firstLine, marked }: LineGroupProps) {
  return (
    <span className="paste-log__group" style={{ "--lines": lines.length } as React.CSSProperties}>
      {lines.map((line, i) => {
        const number = firstLine + i;
        return (
          <span className="paste-log__line" id={`L${number}`} key={number} data-marked={marked === number || undefined}>
            <a href={`#L${number}`} aria-label={`Line ${number}`} data-number={number} />
            <span><LogLine line={line} />{"\n"}</span>
          </span>
        );
      })}
    </span>
  );
});
