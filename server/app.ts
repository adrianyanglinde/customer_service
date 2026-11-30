import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { resolve } from "node:path";
import { existsSync } from "node:fs";
import { AppModule } from "./app.module.js";
import { ApiExceptionFilter } from "./common/filters/api-exception.filter.js";

export async function createApp(
  options: { staticFiles?: boolean; logger?: false } = {},
) {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: options.logger,
  });
  app.getHttpAdapter().getInstance().disable("x-powered-by");
  app.useBodyParser("json", { limit: "32kb" });
  app.useGlobalFilters(new ApiExceptionFilter());
  const origins = process.env.CORS_ORIGINS?.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (origins?.length) app.enableCors({ origin: origins });
  if (options.staticFiles !== false && existsSync(resolve("dist/index.html"))) {
    app.useStaticAssets(resolve("dist"));
    // Preserve SPA deep links, while unknown API endpoints remain JSON 404s.
    app
      .getHttpAdapter()
      .getInstance()
      .get(/^(?!\/api(?:\/|$)).*/, (_req: unknown, res: any) =>
        res.sendFile(resolve("dist/index.html")),
      );
  }
  await app.init();
  return app;
}
