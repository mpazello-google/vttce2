import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { businessDaysAiInput } from "./business-days-ai";
import { interpretBusinessDays } from "./business-days-ai.server";

export const interpretBusinessDaysText = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => businessDaysAiInput.parse(d))
  .handler(async ({ data }) => {
    try {
      return { ok: true as const, ...(await interpretBusinessDays(data.text, data.year, data.month)) };
    } catch (e) {
      console.error("interpretBusinessDays", e);
      return { ok: false as const, error: "Não foi possível interpretar o texto agora. Tente novamente." };
    }
  });
