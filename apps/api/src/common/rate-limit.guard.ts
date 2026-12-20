import { timingSafeEqual } from "node:crypto";
import { ExecutionContext, Injectable } from "@nestjs/common";
import { ThrottlerGuard, type ThrottlerLimitDetail } from "@nestjs/throttler";
import { pluralize } from "@snipbin/shared";
import type { Request } from "express";
import { ApiException } from "./api-exception.js";

@Injectable()
export class RateLimitGuard extends ThrottlerGuard {
  /**
   * Paste pages are rendered on the web server, so without help every reader would share its
   * address. The web server passes on the reader's address and proves itself with a shared key.
   */
  protected override async getTracker(request: Request): Promise<string> {
    const forwarded = request.header("x-snipbin-client-ip");
    if (forwarded && isInternal(request.header("x-snipbin-internal-key"))) return forwarded;
    return request.ip ?? "unknown";
  }

  protected override async throwThrottlingException(_context: ExecutionContext, detail: ThrottlerLimitDetail) {
    const seconds = detail.timeToBlockExpire;
    const wait = seconds < 90 ? pluralize(seconds, "second") : pluralize(Math.ceil(seconds / 60), "minute");
    const isCreate = detail.ttl > 60_000;
    throw new ApiException(
      429,
      "RATE_LIMITED",
      isCreate
        ? `You've created a lot of links in the last hour. Try again in ${wait}.`
        : `Too many requests. Try again in ${wait}.`,
      { retryAfterSeconds: seconds },
    );
  }
}

function isInternal(key: string | undefined): boolean {
  const expected = process.env.INTERNAL_API_KEY;
  if (!expected || !key || key.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(key), Buffer.from(expected));
}
