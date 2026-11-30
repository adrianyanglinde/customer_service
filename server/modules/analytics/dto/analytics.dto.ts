import { z } from "zod";

export const analyticsFilters = z
  .object({
    days: z.number(),
    channel: z.string(),
    project: z.string(),
    department: z.string().optional(),
    game: z.string().optional(),
    agent: z.string().optional(),
    report: z.string().optional(),
    groupBy: z.string().optional(),
  })
  .strict();
export type AnalyticsFilters = z.infer<typeof analyticsFilters>;
export const analyticsQuery = z
  .object({ filters: analyticsFilters.optional() })
  .strict();
