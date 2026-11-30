import { z } from "zod";
export const askRequest = z.object({
  question: z.string().trim().min(1).max(2000),
  mode: z.enum(["demo", "llm"]).default("llm"),
  threadId: z.string().uuid().optional(),
});
export const toolRequest = z.object({
  generationId: z.string().uuid(),
  action: z.enum(["check_order", "check_reward", "check_account"]),
  value: z.string().trim().min(1).max(80),
});
export const feedbackRequest = z.object({
  generationId: z.string().uuid(),
  solved: z.boolean(),
});
