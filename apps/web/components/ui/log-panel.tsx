import type { ReactNode } from "react";
import type { Line, Segment } from "@/lib/ansi";
import { Chip, Secret } from "./chip";

/** One line of a log. */
export function LogLine({ line }: { line: Line }) {
  return line.map((segment, i) => <LogSegment key={i} segment={segment} />);
}

function LogSegment({ segment }: { segment: Segment }) {
  if (segment.kind === "removed") return <Chip ruleId={segment.ruleId} label={segment.label} />;
  if (segment.kind === "secret") return <Secret>{segment.text}</Secret>;
  const { text, className, color, background } = segment;
  if (!className && !color && !background) return text;
  return (
    <span className={className} style={color || background ? { color, background } : undefined}>
      {text}
    </span>
  );
}

interface LogPanelProps {
  lines: Line[];
  bar?: ReactNode;
  foot?: ReactNode;
  numbered?: boolean;
}

/** The terminal panel behind every short log on the site. The paste page has its own LogViewer. */
export function LogPanel({ lines, bar, foot, numbered = false }: LogPanelProps) {
  return (
    <div className="sb-log">
      {bar && <div className="sb-log__bar">{bar}</div>}
      <pre className={numbered ? "sb-log__body sb-log__body--lines" : "sb-log__body"}>
        {lines.map((line, i) => (
          <span key={i} className="app-line">
            <LogLine line={line} />
            {!numbered && "\n"}
          </span>
        ))}
      </pre>
      {foot && <div className="sb-log__foot">{foot}</div>}
    </div>
  );
}
