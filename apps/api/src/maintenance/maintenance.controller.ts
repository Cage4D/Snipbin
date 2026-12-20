import { timingSafeEqual } from "node:crypto";
import { Controller, Get, Headers } from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";
import { RULES, RULESET_VERSION } from "@snipbin/redact";
import type { RulesView } from "@snipbin/shared";
import { ApiException } from "../common/api-exception.js";
import { CREATE_LIMITER, READ_LIMITER } from "../common/rate-limit.storage.js";
import { PrismaService } from "../database/prisma.service.js";
import { CleanupService } from "./cleanup.service.js";

@Controller("api")
@SkipThrottle({ [CREATE_LIMITER]: true, [READ_LIMITER]: true })
export class MaintenanceController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cleanup: CleanupService,
  ) {}

  @Get("health")
  async health() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { status: "ok", db: "ok", rulesetVersion: RULESET_VERSION };
  }

  @Get("rules")
  rules(): RulesView {
    return { rulesetVersion: RULESET_VERSION, rules: [...RULES] };
  }

  /** Called once a day by Vercel Cron, which sends CRON_SECRET as a bearer token. */
  @Get("internal/cleanup")
  async runCleanup(@Headers("authorization") authorization = "") {
    const expected = `Bearer ${process.env.CRON_SECRET}`;
    const allowed =
      process.env.CRON_SECRET &&
      authorization.length === expected.length &&
      timingSafeEqual(Buffer.from(authorization), Buffer.from(expected));
    if (!allowed) throw new ApiException(404, "NOT_FOUND", "There is nothing at this address.");
    return { emptied: await this.cleanup.run() };
  }
}
