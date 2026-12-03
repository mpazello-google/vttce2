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

/**
 * Endereço do formulário de presença. O link é sempre montado a partir do
 * endereço do próprio app: um domínio fixo levaria o estagiário a outra cópia
 * do projeto (por exemplo, depois de um remix).
 */
export function attendanceLinkUrl(origin: string, token: string): string {
  return `${origin.replace(/\/+$/, "")}/presenca/${token}`;
}

export function attendanceLinkMessage(name: string, monthLabel: string, url: string): string {
  return `Olá, ${name}!\n\nSegue seu link para programar a presença mensal referente à competência ${monthLabel}. Este registro é feito antecipadamente: informe os dias em que você estará presente para o cálculo do vale-transporte.\n\n${url}\n\nEste link é exclusivo para a sua programação nessa competência e pode ser acessado sem login.`;
}