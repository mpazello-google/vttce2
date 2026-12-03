import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { linkAttendanceSchema, linkTokenSchema, linkWriteSchema } from "./attendance-link-schema";

function publicClient(url: string | undefined, key: string | undefined) {
  if (!url || !key) throw new Error("Serviço indisponível.");
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key);
      return fetch(input, { ...init, headers });
    } },
  });
}

export const readLinkAttendance = createServerFn({ method: "POST" })
  .inputValidator(linkTokenSchema)
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const client = publicClient(process.env["SUPABASE_URL"], process.env["SUPABASE_PUBLISHABLE_KEY"]);
    const result = await client.rpc("read_link_attendance", { p_token: data.token });
    if (result.error) throw new Error("Não foi possível consultar a presença.");
    return result.data === null ? null : linkAttendanceSchema.parse(result.data);
  });

export const writeLinkAttendance = createServerFn({ method: "POST" })
  .inputValidator(linkWriteSchema)
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const client = publicClient(process.env["SUPABASE_URL"], process.env["SUPABASE_PUBLISHABLE_KEY"]);
    const result = await client.rpc("write_link_attendance", { p_token: data.token, p_day: data.day, p_present: data.present });
    if (result.error) throw new Error("Não foi possível salvar. Confira se o link está ativo e o dia é útil.");
    return { saved: true };
  });