import { analyticsFilters } from "../../analytics/dto/analytics.dto.js";
import { z } from "zod";
export const generationRequest = z
  .object({
    scene: z.literal("analytics"),
    prompt: z.string().trim().min(1).max(2000),
    mode: z.enum(["demo", "llm"]),
    filters: analyticsFilters.optional(),
  })
  .strict();
export type GenerateDto = z.infer<typeof generationRequest>;
