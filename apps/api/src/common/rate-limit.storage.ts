import { createHash } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { ThrottlerStorageService, type ThrottlerStorage } from "@nestjs/throttler";
import { PrismaService } from "../database/prisma.service.js";

export const CREATE_LIMITER = "create";
export const READ_LIMITER = "read";

type StorageRecord = Awaited<ReturnType<ThrottlerStorage["increment"]>>;

/**
 * Creates are counted in Postgres so the limit holds across serverless instances. Reads are counted
 * in memory: that limit only softens bursts, and isn't worth a database write per view.
 */
@Injectable()
export class RateLimitStorage implements ThrottlerStorage {
  private readonly memory = new ThrottlerStorageService();

  constructor(private readonly prisma: PrismaService) {}

  async increment(key: string, ttl: number, limit: number, blockMs: number, limiter: string): Promise<StorageRecord> {
    if (limiter !== CREATE_LIMITER) return this.memory.increment(key, ttl, limit, blockMs, limiter);

    const id = createHash("sha256").update(key).digest("hex");
    const windowEnd = new Date(Date.now() + ttl);
    // One statement, so two requests at the same moment can't both read the old count.
    const [row] = await this.prisma.$queryRaw<{ hits: number; expiresAt: Date }[]>`
      INSERT INTO "RateLimit" ("key", "hits", "expiresAt") VALUES (${id}, 1, ${windowEnd})
      ON CONFLICT ("key") DO UPDATE SET
        "hits" = CASE WHEN "RateLimit"."expiresAt" <= ${new Date()} THEN 1 ELSE "RateLimit"."hits" + 1 END,
        "expiresAt" = CASE WHEN "RateLimit"."expiresAt" <= ${new Date()} THEN ${windowEnd} ELSE "RateLimit"."expiresAt" END
      RETURNING "hits", "expiresAt"`;
    const secondsLeft = Math.max(1, Math.ceil((row!.expiresAt.getTime() - Date.now()) / 1000));
    return {
      totalHits: row!.hits,
      timeToExpire: secondsLeft,
      isBlocked: row!.hits > limit,
      timeToBlockExpire: secondsLeft,
    };
  }
}
