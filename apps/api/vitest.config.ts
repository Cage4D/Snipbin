import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Nest finds constructor dependencies through decorator metadata, which only swc emits here.
  plugins: [swc.vite({ jsc: { transform: { legacyDecorator: true, decoratorMetadata: true } } })],
  test: {
    name: "api",
    include: ["test/**/*.test.ts"],
    globalSetup: "./test/global-setup.ts",
    setupFiles: ["reflect-metadata"],
    // All files share one database.
    fileParallelism: false,
    hookTimeout: 60_000,
  },
});
