import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/main.ts"],
  format: "esm",
  target: "node20",
  minify: true,
  clean: true,
  banner: { js: "#!/usr/bin/env node" },
  // Everything goes into one file, so `npx snipbin` downloads a single small package.
  noExternal: [/.*/],
});
