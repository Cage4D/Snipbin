/**
 * The address of the person reading a page, or undefined when nothing we trust has told us. Only the
 * last address counts: a proxy adds the one it saw at the end, and the rest is up to the visitor.
 * Vercel replaces the header. Elsewhere, set TRUST_PROXY=1 when a proxy in front adds it.
 */
export function readerAddress(forwardedFor: string | null, env: Record<string, string | undefined> = process.env): string | undefined {
  if (env.VERCEL !== "1" && env.TRUST_PROXY !== "1") return undefined;
  return forwardedFor?.split(",").at(-1)?.trim() || undefined;
}
