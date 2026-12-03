export function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

export function isWeekend(year: number, month: number, day: number): boolean {
  const wd = new Date(year, month, day).getDay();
  return wd === 0 || wd === 6;
}

export function businessDays(year: number, month: number): number[] {
  const out: number[] = [];
  for (let d = 1; d <= daysInMonth(year, month); d++) if (!isWeekend(year, month, d)) out.push(d);
  return out;
}

export function isoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function canRegisterAttendance(day: number, monthBusinessDays: readonly number[]): boolean {
  return monthBusinessDays.includes(day);
}

/** Valor do vale-transporte: dias de presença × valor diário (ida e volta). */
export function voucherTotal(presentDays: number, dailyFare: number): number {
  return Math.round(presentDays * dailyFare * 100) / 100;
}

/** Valor diário digitado em formato brasileiro: "10,60" → 10.6; vazio ou inválido → 0. */
export function parseDailyFare(input: string): number {
  const n = Number(input.trim().replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
