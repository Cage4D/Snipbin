/** The address people open. On Vercel it is the project's production domain unless PUBLIC_URL is set. */
export function publicUrl(): string {
  const vercelDomain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const url = process.env.PUBLIC_URL || (vercelDomain ? `https://${vercelDomain}` : "http://localhost:3000");
  return url.replace(/\/+$/, "");
}
