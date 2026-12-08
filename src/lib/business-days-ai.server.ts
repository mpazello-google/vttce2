import { streamResponse } from "@lovable.dev/ai-gateway";
import { businessDays, daysInMonth } from "./vale-transporte";
import { sanitizeBusinessDays } from "./business-days-ai";

const WD = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

export async function interpretBusinessDays(text: string, year: number, month: number) {
  const n = daysInMonth(year, month);
  const cal = Array.from({ length: n }, (_, k) => `${k + 1} (${WD[new Date(year, month, k + 1).getDay()]})`).join(", ");
  const stream = await streamResponse({
    model: "openai/gpt-6-astra",
    instructions:
      "Você configura os dias úteis de um mês para o controle de presença de estagiários de um Tribunal de Contas. " +
      "Por padrão, dias úteis são de segunda a sexta. Aplique o que o texto do usuário disser (feriados, pontos facultativos, recessos — dias de recesso ou fora do período de comparecimento informado NÃO são úteis —, expedientes extras em fins de semana etc.). " +
      "Devolva a lista completa final de dias úteis do mês e uma explicação curta em português do que mudou em relação ao padrão.",
    input: `Mês: ${month + 1}/${year} (${n} dias). Calendário: ${cal}.\nPadrão seg–sex: ${businessDays(year, month).join(", ")}.\n\nTexto do usuário:\n${text}`,
    text: {
      format: {
        type: "json_schema",
        name: "dias_uteis",
        strict: true,
        schema: {
          type: "object",
          additionalProperties: false,
          required: ["days", "explanation"],
          properties: {
            days: { type: "array", items: { type: "integer" } },
            explanation: { type: "string" },
          },
        },
      },
    },
  });
  let out = "";
  for await (const ev of stream) {
    if (ev.type === "response.output_text.delta") out += ev.delta;
  }
  const parsed = JSON.parse(out) as { days: number[]; explanation: string };
  return { days: sanitizeBusinessDays(parsed.days, n), explanation: String(parsed.explanation) };
}
