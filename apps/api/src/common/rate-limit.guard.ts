import { createHash, timingSafeEqual } from "node:crypto";
import { type CanActivate, type ExecutionContext, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { pluralize } from "@snipbin/shared";
import type { Request, Response } from "express";
import { PrismaService } from "../database/prisma.service.js";
import { ApiException } from "./api-exception.js";

const HOUR = 60 * 60 * 1000;
const MINUTE = 60 * 1000;
const READS_PER_MINUTE = 300;

/** Which limit a route or controller counts towards. Routes without it count as reads. */
export const RateLimit = Reflector.createDecorator<"create" | "read" | "none">();

interface Usage {
  hits: number;
  expiresAt: Date;
}

/**
 * Written here rather than taken from @nestjs/throttler, which loads Nest with require(). Nest 12 is
 * ES modules only, and Vercel's loader refuses that.
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly createsPerHour = Number(process.env.CREATE_LIMIT_PER_HOUR ?? 30);
  private readonly reads = new Map<string, number>();
  private readsExpireAt = new Date(0);

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const kind = this.reflector.getAllAndOverride(RateLimit, [context.getHandler(), context.getClass()]) ?? "read";
    if (kind === "none") return true;

    const http = context.switchToHttp();
    const sender = senderAddress(http.getRequest<Request>());
    const isCreate = kind === "create";
    const { hits, expiresAt } = isCreate ? await this.countCreate(sender) : this.countRead(sender);
    const limit = isCreate ? this.createsPerHour : READS_PER_MINUTE;
    const response = http.getResponse<Response>();
    response.setHeader("X-RateLimit-Remaining", Math.max(0, limit - hits));
    if (hits <= limit) return true;

    const seconds = Math.max(1, Math.ceil((expiresAt.getTime() - Date.now()) / 1000));
    const wait = seconds < 90 ? pluralize(seconds, "second") : pluralize(Math.ceil(seconds / 60), "minute");
    response.setHeader("Retry-After", seconds);
    throw new ApiException(
      429,
      "RATE_LIMITED",
      isCreate
        ? `You've created a lot of links in the last hour. Try again in ${wait}.`
        : `Too many requests. Try again in ${wait}.`,
      { retryAfterSeconds: seconds },
    );
  }

  /** Counted in Postgres, so the limit holds across serverless instances. */
  private async countCreate(sender: string): Promise<Usage> {
    const key = createHash("sha256").update(`create:${sender}`).digest("hex");
    const now = new Date();
    const windowEnd = new Date(now.getTime() + HOUR);
    // One statement, so two requests at the same moment can't both read the old count.
    const [usage] = await this.prisma.$queryRaw<Usage[]>`
      INSERT INTO "RateLimit" ("key", "hits", "expiresAt") VALUES (${key}, 1, ${windowEnd})
      ON CONFLICT ("key") DO UPDATE SET
        "hits" = CASE WHEN "RateLimit"."expiresAt" <= ${now} THEN 1 ELSE "RateLimit"."hits" + 1 END,
        "expiresAt" = CASE WHEN "RateLimit"."expiresAt" <= ${now} THEN ${windowEnd} ELSE "RateLimit"."expiresAt" END
      RETURNING "hits", "expiresAt"`;
    return usage!;
  }

  /** Counted in memory: this limit only softens bursts, and isn't worth a database write per view. */
  private countRead(sender: string): Usage {
    const now = Date.now();
    // Everyone shares one window, so forgetting old senders is a single clear.
    if (now >= this.readsExpireAt.getTime()) {
      this.reads.clear();
      this.readsExpireAt = new Date(now + MINUTE);
    }
    const hits = (this.reads.get(sender) ?? 0) + 1;
    this.reads.set(sender, hits);
    return { hits, expiresAt: this.readsExpireAt };
  }
}

/**
 * Paste pages are rendered on the web server, so without help every reader would share its address.
 * The web server passes on the reader's address and proves itself with a shared key.
 */
function senderAddress(request: Request): string {
  const forwarded = request.header("x-snipbin-client-ip");
  if (forwarded && isInternal(request.header("x-snipbin-internal-key"))) return forwarded;
  return request.ip ?? "unknown";
}

function isInternal(key: string | undefined): boolean {
  const expected = process.env.INTERNAL_API_KEY;
  if (!expected || !key || key.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(key), Buffer.from(expected));
}
