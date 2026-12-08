import { z } from "zod";

export const businessDaysAiInput = z.object({
  text: z.string().trim().min(3).max(4000),
  year: z.number().int().min(2000).max(2100),
  month: z.number().int().min(0).max(11),
});

/** Mantém só dias válidos do mês, sem repetição, em ordem. */
export function sanitizeBusinessDays(days: readonly number[], daysInMonth: number): number[] {
  return [...new Set(days.filter((d) => Number.isInteger(d) && d >= 1 && d <= daysInMonth))].sort((a, b) => a - b);
}
