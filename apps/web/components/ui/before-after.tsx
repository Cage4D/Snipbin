import type { Line } from "@/lib/ansi";
import { LogPanel } from "./log-panel";
import { Pill } from "./pill";

/** The same log twice. Only the secrets differ. */
export function BeforeAfter({ before, after, count }: { before: Line[]; after: Line[]; count: number }) {
  return (
    <div className="sb-ba">
      <div data-before>
        <div className="sb-ba__lab">
          <span>What you pasted</span>
          <Pill tone="found-paper">{count} secrets</Pill>
        </div>
        <LogPanel lines={before} />
      </div>
      <div data-after>
        <div className="sb-ba__lab">
          <span>What our server received</span>
          <Pill tone="clean-paper">✓ 0 secrets</Pill>
        </div>
        <LogPanel lines={after} />
      </div>
    </div>
  );
}
