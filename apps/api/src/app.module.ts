import { Module } from "@nestjs/common";
import { APP_FILTER, APP_GUARD } from "@nestjs/core";
import { ApiExceptionFilter } from "./common/api-exception.filter.js";
import { RateLimitGuard } from "./common/rate-limit.guard.js";
import { DatabaseModule } from "./database/database.module.js";
import { CleanupService } from "./maintenance/cleanup.service.js";
import { MaintenanceController } from "./maintenance/maintenance.controller.js";
import { PastesController } from "./pastes/pastes.controller.js";
import { PastesService } from "./pastes/pastes.service.js";

@Module({
  imports: [DatabaseModule],
  controllers: [PastesController, MaintenanceController],
  providers: [
    PastesService,
    CleanupService,
    { provide: APP_GUARD, useClass: RateLimitGuard },
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
  ],
})
export class AppModule {}
