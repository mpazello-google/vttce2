import { daysInMonth, isoDate, voucherTotal } from "@/lib/vale-transporte";

export type ReportIntern = {
  id: string;
  name: string;
  registration: string | null;
  daily_fare: number;
};

export function buildMonthlyReport(
  interns: readonly ReportIntern[],
  selectedIds: ReadonlySet<string>,
  attendance: ReadonlySet<string>,
  year: number,
  month: number,
) {
  const rows = interns.filter((intern) => selectedIds.has(intern.id)).map((intern) => {
    const presentDays: number[] = [];
    for (let day = 1; day <= daysInMonth(year, month); day++) {
      if (attendance.has(`${intern.id}|${isoDate(year, month, day)}`)) presentDays.push(day);
    }
    return { ...intern, presentDays, count: presentDays.length, total: voucherTotal(presentDays.length, intern.daily_fare) };
  });
  return {
    rows,
    totalDays: rows.reduce((total, row) => total + row.count, 0),
    totalFare: Math.round(rows.reduce((total, row) => total + row.total, 0) * 100) / 100,
  };
}

export type MonthlyReport = ReturnType<typeof buildMonthlyReport>;