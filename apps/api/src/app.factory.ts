import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { MAX_BODY_BYTES } from "@snipbin/shared";
import { AppModule } from "./app.module.js";
import { isBehindProxy } from "./common/behind-proxy.js";

/** One place to configure the app, so tests run exactly what production runs. */
export async function createApp(): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
    logger: ["error", "warn", "log"],
  });
  // Without a proxy in front, X-Forwarded-For is whatever the visitor typed.
  app.set("trust proxy", isBehindProxy() ? 1 : false);
  app.disable("x-powered-by");
  app.useBodyParser("json", { limit: MAX_BODY_BYTES });
  app.enableShutdownHooks();
  return app;
}
