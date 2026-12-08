import { describe, it, expect } from "vitest";
import { businessDays, canRegisterAttendance, parseDailyFare, voucherTotal } from "@/lib/vale-transporte";

describe("vale-transporte", () => {
  it("só permite cadastrar presença nos dias úteis do calendário mensal", () => {
    const defaultDays = businessDays(2026, 11);
    expect(canRegisterAttendance(5, defaultDays)).toBe(false);
    expect(canRegisterAttendance(3, defaultDays)).toBe(true);
    const customDays = defaultDays.filter((day) => day !== 3).concat(5);
    expect(canRegisterAttendance(3, customDays)).toBe(false);
    expect(canRegisterAttendance(5, customDays)).toBe(true);
    expect(canRegisterAttendance(3, [])).toBe(false);
  });
  it("valor = dias de presença × valor diário", () => {
    expect(voucherTotal(18, 10.6)).toBe(190.8);
  });
  it("dias úteis excluem sábado e domingo", () => {
    // Dezembro/2026: 31 dias, 23 dias úteis
    expect(businessDays(2026, 11)).toHaveLength(23);
  });
  it("valor diário aceita vírgula decimal brasileira", () => {
    expect(parseDailyFare("10,60")).toBe(10.6);
    expect(parseDailyFare(" 8 ")).toBe(8);
    expect(parseDailyFare("")).toBe(0);
    expect(parseDailyFare("abc")).toBe(0);
    expect(parseDailyFare("-5")).toBe(0);
  });
});

import { sanitizeBusinessDays } from "@/lib/business-days-ai";
describe("dias úteis interpretados pela IA", () => {
  it("descarta dias fora do mês e repetidos, e ordena", () => {
    expect(sanitizeBusinessDays([5, 3, 3, 0, 32, 31, 2.5], 31)).toEqual([3, 5, 31]);
    expect(sanitizeBusinessDays([31], 30)).toEqual([]);
  });
});
