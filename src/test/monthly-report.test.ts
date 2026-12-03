import { describe, expect, it } from "vitest";
import { buildMonthlyReport } from "@/lib/monthly-report";

const interns = [
  { id: "ana", name: "Ana", registration: "001", daily_fare: 10.6 },
  { id: "bia", name: "Bia", registration: null, daily_fare: 8 },
  { id: "caio", name: "Caio", registration: "003", daily_fare: 12 },
];
const attendance = new Set(["ana|2026-12-01", "ana|2026-12-03", "ana|2026-11-30", "bia|2026-12-02", "ana|2027-12-01"]);

describe("relatório mensal", () => {
  it("inclui todos os estagiários quando todos são selecionados, mesmo sem presença", () => {
    const report = buildMonthlyReport(interns, new Set(interns.map((intern) => intern.id)), attendance, 2026, 11);
    expect(report.rows.map((row) => row.id)).toEqual(["ana", "bia", "caio"]);
    expect(report.rows.find((row) => row.id === "caio")?.count).toBe(0);
  });

  it("emite somente os estagiários escolhidos e soma somente seus valores", () => {
    const report = buildMonthlyReport(interns, new Set(["bia"]), attendance, 2026, 11);
    expect(report.rows.map((row) => row.id)).toEqual(["bia"]);
    expect(report.totalFare).toBe(8);
    expect(report.totalDays).toBe(1);
  });

  it("limita presenças à competência escolhida, incluindo o ano", () => {
    const report = buildMonthlyReport(interns, new Set(["ana"]), attendance, 2026, 11);
    expect(report.rows[0]?.presentDays).toEqual([1, 3]);
    expect(report.rows[0]?.total).toBe(21.2);
  });

  it("não inclui estagiários quando a seleção está vazia", () => {
    expect(buildMonthlyReport(interns, new Set(), attendance, 2026, 11)).toEqual({ rows: [], totalDays: 0, totalFare: 0 });
  });
});