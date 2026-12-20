import { Module } from "@nestjs/common";
import { APP_FILTER, APP_GUARD } from "@nestjs/core";
import { ThrottlerModule } from "@nestjs/throttler";
import { ApiExceptionFilter } from "./common/api-exception.filter.js";
import { RateLimitGuard } from "./common/rate-limit.guard.js";
import { CREATE_LIMITER, RateLimitStorage, READ_LIMITER } from "./common/rate-limit.storage.js";
import { DatabaseModule } from "./database/database.module.js";
import { PrismaService } from "./database/prisma.service.js";
import { CleanupService } from "./maintenance/cleanup.service.js";
import { MaintenanceController } from "./maintenance/maintenance.controller.js";
import { PastesController } from "./pastes/pastes.controller.js";
import { PastesService } from "./pastes/pastes.service.js";

const HOUR = 60 * 60 * 1000;
const MINUTE = 60 * 1000;

@Module({
  imports: [
    DatabaseModule,
    ThrottlerModule.forRootAsync({
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => ({
        storage: new RateLimitStorage(prisma),
        throttlers: [
          { name: CREATE_LIMITER, ttl: HOUR, limit: Number(process.env.CREATE_LIMIT_PER_HOUR ?? 30) },
          { name: READ_LIMITER, ttl: MINUTE, limit: 300 },
        ],
      }),
    }),
  ],
  controllers: [PastesController, MaintenanceController],
  providers: [
    PastesService,
    CleanupService,
    { provide: APP_GUARD, useClass: RateLimitGuard },
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
  ],
})
export class AppModule {}
