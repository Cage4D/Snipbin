const UNITS = [
  ["day", 86_400_000],
  ["h", 3_600_000],
  ["min", 60_000],
] as const;

/** "3 min", "23 h", "2 days" */
function duration(ms: number): string {
  for (const [unit, size] of UNITS) {
    const amount = Math.floor(ms / size);
    if (amount >= 1) return `${amount} ${unit}${unit === "day" && amount > 1 ? "s" : ""}`;
  }
  return "less than a minute";
}

export function timeAgo(iso: string, now = Date.now()): string {
  const ms = now - Date.parse(iso);
  return ms < 60_000 ? "just now" : `${duration(ms)} ago`;
}

export function timeUntil(iso: string, now = Date.now()): string {
  // Rounded to the nearest minute, so a link made a second ago says "1 day" and not "23 h".
  return `in ${duration(Math.round((Date.parse(iso) - now) / 60_000) * 60_000)}`;
}
