import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { PrismaService } from "./database/prisma.service.js";
import { PastesService } from "./pastes/pastes.service.js";
import { AppModule } from "./app.module.js";
import { DEMO_PASTES } from "./seed/demo-pastes.js";

/** Adds the demo pastes once. Safe to run on every deploy. */
const app = await NestFactory.createApplicationContext(AppModule, { logger: ["error", "warn"] });
try {
  const existing = await app.get(PrismaService).paste.count({ where: { isDemo: true } });
  if (existing > 0) {
    console.log(`Seed: ${existing} demo pastes already there`);
  } else {
    const pastes = app.get(PastesService);
    for (const { hoursAgo, ...paste } of DEMO_PASTES) {
      await pastes.createDemo(paste, new Date(Date.now() - hoursAgo * 60 * 60 * 1000));
    }
    console.log(`Seed: added ${DEMO_PASTES.length} demo pastes`);
  }
} finally {
  await app.close();
}
