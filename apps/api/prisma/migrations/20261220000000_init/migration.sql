-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "PasteSource" AS ENUM ('WEB', 'CLI');

-- CreateTable
CREATE TABLE "Paste" (
    "id" TEXT NOT NULL,
    "title" VARCHAR(120),
    "content" TEXT NOT NULL,
    "source" "PasteSource" NOT NULL,
    "clientVersion" VARCHAR(32),
    "byteSize" INTEGER NOT NULL,
    "lineCount" INTEGER NOT NULL,
    "sha256" CHAR(64) NOT NULL,
    "redactions" JSONB NOT NULL,
    "serverScanFindings" INTEGER NOT NULL DEFAULT 0,
    "serverScanRulesetVersion" VARCHAR(16) NOT NULL,
    "deleteTokenHash" CHAR(64) NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "views" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(3),

    CONSTRAINT "Paste_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RateLimit" (
    "key" TEXT NOT NULL,
    "hits" INTEGER NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "RateLimit_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "Paste_expiresAt_idx" ON "Paste"("expiresAt");

-- CreateIndex
CREATE INDEX "Paste_isDemo_createdAt_idx" ON "Paste"("isDemo", "createdAt");

-- CreateIndex
CREATE INDEX "RateLimit_expiresAt_idx" ON "RateLimit"("expiresAt");

