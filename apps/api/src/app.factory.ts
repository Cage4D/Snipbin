import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { MAX_BODY_BYTES } from "@snipbin/shared";
import { AppModule } from "./app.module.js";

/** One place to configure the app, so tests run exactly what production runs. */
export async function createApp(): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
    logger: ["error", "warn", "log"],
  });
  // One proxy in front: the web app locally, Vercel's router in production.
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.useBodyParser("json", { limit: MAX_BODY_BYTES });
  app.enableShutdownHooks();
  return app;
}
