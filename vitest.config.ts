import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      { test: { name: "shared", include: ["packages/shared/test/**/*.test.ts"] } },
      { test: { name: "redact", include: ["packages/redact/test/**/*.test.ts"] } },
      "apps/*/vitest.config.ts",
      "packages/cli/vitest.config.ts",
    ],
  },
});
