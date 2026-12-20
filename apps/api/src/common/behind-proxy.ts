/**
 * Whether the last address in X-Forwarded-For was added by a server we trust. Vercel replaces the
 * header with the visitor's real address. Set TRUST_PROXY=1 when running behind a proxy that adds it.
 */
export function isBehindProxy(env = process.env): boolean {
  return env.VERCEL === "1" || env.TRUST_PROXY === "1";
}
