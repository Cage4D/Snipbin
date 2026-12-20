import type { NextConfig } from "next";
import { apiUrl } from "./lib/api-url";

const config: NextConfig = {
  poweredByHeader: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
  // One origin for the browser and the CLI, so there is no CORS setup. On Vercel, vercel.json sends
  // these paths to the API before they get here.
  async rewrites() {
    return ["/api/:path*", "/raw/:path*"].map((source) => ({ source, destination: `${apiUrl()}${source}` }));
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          // Anyone with a link can read it, so never tell another site which paste a visitor came from.
          { key: "Referrer-Policy", value: "strict-origin" },
        ],
      },
    ];
  },
};

export default config;
