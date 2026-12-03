import { describe, it, expect } from "vitest";
import { linkTokenSchema, linkWriteSchema } from "@/lib/attendance-link-schema";

describe("preenchimento por link", () => {
  const token = "a9375188-89d6-4f78-b766-53fb94c67a50";
  it("exige um identificador exclusivo válido", () => {
    expect(linkTokenSchema.safeParse({ token: "1" }).success).toBe(false);
    expect(linkTokenSchema.safeParse({ token }).success).toBe(true);
  });
  it("não aceita escolher outro estagiário, mês ou ano na alteração", () => {
    expect(linkWriteSchema.parse({ token, day: 3, present: true, internId: "outro", yearMonth: "2027-01" }))
      .toEqual({ token, day: 3, present: true });
    expect(linkWriteSchema.safeParse({ token, day: 0, present: true }).success).toBe(false);
    expect(linkWriteSchema.safeParse({ token, day: 32, present: true }).success).toBe(false);
  });
});