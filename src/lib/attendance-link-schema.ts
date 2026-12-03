import { z } from "zod";

export const linkTokenSchema = z.object({ token: z.string().uuid() });
export const linkWriteSchema = linkTokenSchema.extend({
  day: z.number().int().min(1).max(31),
  present: z.boolean(),
});
export const linkAttendanceSchema = z.object({
  name: z.string(),
  yearMonth: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  businessDays: z.array(z.number().int()),
  presentDays: z.array(z.number().int()),
});