import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Read directly rather than with env(), which throws: `prisma generate` runs without a database.
  // Neon's pooled address can't hold the lock a migration needs, so use its direct one if there is one.
  datasource: { url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "" },
});
