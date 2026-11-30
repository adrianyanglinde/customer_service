import { Module } from "@nestjs/common";
import { DatabaseModule } from "./database/database.module.js";
import { StudioModule } from "./modules/studio/studio.module.js";
import { FaqModule } from "./modules/faq/faq.module.js";
import { AnalyticsModule } from "./modules/analytics/analytics.module.js";
@Module({ imports: [DatabaseModule, StudioModule, FaqModule, AnalyticsModule] })
export class AppModule {}
