import { Injectable } from "@nestjs/common";
import { analytics } from "../../database/data.js";
import type { AnalyticsFilters } from "./dto/analytics.dto.js";

@Injectable()
export class AnalyticsService {
  query(filters?: AnalyticsFilters) {
    return {
      context: analytics(filters || {}),
      refreshed: new Date().toISOString(),
    };
  }
}
