import { Body, Controller, HttpCode, Post } from "@nestjs/common";
import { AnalyticsService } from "./analytics.service.js";
import { analyticsQuery } from "./dto/analytics.dto.js";

@Controller("api/analytics")
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Post("query")
  @HttpCode(200)
  query(@Body() body: unknown) {
    return this.analytics.query(analyticsQuery.parse(body).filters);
  }
}
