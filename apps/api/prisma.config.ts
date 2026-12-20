import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Read directly rather than with env(), which throws: `prisma generate` runs without a database.
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
