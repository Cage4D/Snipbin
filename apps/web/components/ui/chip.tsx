import { labelFor } from "@snipbin/redact";

interface ChipProps {
  ruleId: string;
  /** Defaults to the rule's own label. The home page passes shorter words to match its approved copy. */
  label?: string;
  count?: number;
  size?: "md" | "lg";
}

/** What replaces a secret in a shared log. */
export function Chip({ ruleId, label = labelFor(ruleId) ?? "Secret", count, size = "md" }: ChipProps) {
  return (
    <span className={size === "lg" ? "sb-chip sb-chip--lg" : "sb-chip"} data-rule={ruleId}>
      {label} removed{count !== undefined && ` ×${count}`}
    </span>
  );
}

/** A secret that is about to be removed. Outside the editor, the text must be cut short with "…". */
export function Secret({ children }: { children: string }) {
  return <span className="sb-secret">{children}</span>;
}
