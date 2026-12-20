/** Human size in decimal units, matching how the 1 MB limit is described: 84210 → "84 KB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1000) return `${bytes} ${bytes === 1 ? "byte" : "bytes"}`;
  if (bytes < 999_500) return `${Math.round(bytes / 1000)} KB`;
  const megabytes = bytes / 1_000_000;
  // Round up so a log just over the limit never reads "This log is 1 MB. Snipbin accepts up to 1 MB."
  const rounded = bytes > 1_000_000 ? Math.ceil(megabytes * 10) / 10 : 1;
  return `${rounded} MB`;
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? singular : plural}`;
}

/** One line of plain text. Titles get pasted in with tabs and line breaks, which the server refuses. */
export function toOneLine(text: string): string {
  return text.replace(/\p{Cc}+/gu, " ").trim();
}

/** "AWS access key ×1, GitHub token ×2" */
export function formatRemovals(items: { label: string; count: number }[]): string {
  return items.map((item) => `${item.label} ×${item.count}`).join(", ");
}
