/** Where the web server reaches the API. On Vercel both share one domain, split by path. */
export function apiUrl(): string {
  const vercelDomain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return process.env.API_URL || (vercelDomain ? `https://${vercelDomain}` : "http://localhost:4000");
}
