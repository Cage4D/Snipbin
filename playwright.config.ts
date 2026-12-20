import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";

// Its own ports and database, so it can run next to `pnpm dev` and never touches your data.
const port = 3100;
const apiPort = 4100;
// Point this at the live site to run the read-only checks there.
const liveUrl = process.env.E2E_URL;
export const baseURL = liveUrl ?? `http://localhost:${port}`;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] },
    },
    { name: "phone", testMatch: /golden-path|accessibility/, use: { ...devices["Pixel 7"], permissions: ["clipboard-read", "clipboard-write"] } },
  ],
  // The same command the README gives, so these tests also prove that it works.
  webServer: liveUrl
    ? undefined
    : {
        command: "pnpm start",
        url: baseURL,
        timeout: 300_000,
        gracefulShutdown: { signal: "SIGTERM", timeout: 15_000 },
        env: {
          PORT: String(port),
          API_PORT: String(apiPort),
          DATA_DIR: join(tmpdir(), "snipbin-e2e"),
          CREATE_LIMIT_PER_HOUR: "1000",
        },
      },
});
