import { Body, Controller, Delete, Get, Header, Headers, HttpCode, Logger, Param, Post, Query } from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";
import type { CreatePasteResult, PasteSummary, PasteView } from "@snipbin/shared";
import { CREATE_LIMITER, READ_LIMITER } from "../common/rate-limit.storage.js";
import { CleanupService } from "../maintenance/cleanup.service.js";
import { PastesService } from "./pastes.service.js";

@Controller()
export class PastesController {
  private readonly logger = new Logger(PastesController.name);

  constructor(
    private readonly pastes: PastesService,
    private readonly cleanup: CleanupService,
  ) {}

  @Post("api/pastes")
  @SkipThrottle({ [READ_LIMITER]: true })
  async create(@Body() body: unknown): Promise<CreatePasteResult> {
    const result = await this.pastes.create(body);
    // There is no background process on serverless, so each create sweeps up after expired pastes.
    // The sender's link is already saved: a failed sweep must not fail their request.
    await this.cleanup.run().catch(() => this.logger.warn("Cleanup after create failed"));
    return result;
  }

  @Get("api/pastes/:id")
  @SkipThrottle({ [CREATE_LIMITER]: true })
  @Header("Cache-Control", "no-store")
  view(@Param("id") id: string): Promise<PasteView> {
    return this.pastes.view(id);
  }

  @Delete("api/pastes/:id")
  @SkipThrottle({ [CREATE_LIMITER]: true })
  @HttpCode(204)
  delete(@Param("id") id: string, @Headers("x-delete-token") token?: string): Promise<void> {
    return this.pastes.delete(id, token);
  }

  @Get("raw/:id")
  @SkipThrottle({ [CREATE_LIMITER]: true })
  @Header("Content-Type", "text/plain; charset=utf-8")
  @Header("Cache-Control", "no-store")
  // Without this a browser could decide that a log full of tags is a web page and run it.
  @Header("X-Content-Type-Options", "nosniff")
  raw(@Param("id") id: string, @Query("ansi") ansi?: string): Promise<string> {
    return this.pastes.rawText(id, ansi === "1");
  }

  @Get("api/demo-pastes")
  @SkipThrottle({ [CREATE_LIMITER]: true })
  async demo(): Promise<{ items: PasteSummary[] }> {
    return { items: await this.pastes.demoPastes() };
  }
}
