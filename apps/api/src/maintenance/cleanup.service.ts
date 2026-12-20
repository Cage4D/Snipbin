import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service.js";

const KEEP_EXPIRED_ROW_MS = 30 * 24 * 60 * 60 * 1000;

@Injectable()
export class CleanupService {
  private readonly logger = new Logger(CleanupService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Deletes the log from every expired paste. The empty row stays for 30 days so the link can say
   * when it expired instead of looking mistyped.
   */
  async run(now = new Date()): Promise<number> {
    const emptied = await this.prisma.paste.updateMany({
      where: { expiresAt: { lt: now }, content: { not: "" } },
      data: { content: "", title: null },
    });
    await this.prisma.paste.deleteMany({
      where: { expiresAt: { lt: new Date(now.getTime() - KEEP_EXPIRED_ROW_MS) } },
    });
    await this.prisma.rateLimit.deleteMany({ where: { expiresAt: { lt: now } } });
    if (emptied.count > 0) this.logger.log(`Deleted the content of ${emptied.count} expired pastes`);
    return emptied.count;
  }
}
