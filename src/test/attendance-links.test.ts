import { describe, it, expect } from "vitest";
import { attendanceLinkMessage, attendanceLinkUrl, linkTokenSchema, linkWriteSchema } from "@/lib/attendance-link-schema";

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

describe("endereço do link de presença", () => {
  const token = "a9375188-89d6-4f78-b766-53fb94c67a50";
  it("usa o endereço do próprio app, sem domínio fixo", () => {
    expect(attendanceLinkUrl("https://outra-copia.lovable.app", token)).toBe(`https://outra-copia.lovable.app/presenca/${token}`);
    expect(attendanceLinkUrl("http://localhost:8080", token)).toBe(`http://localhost:8080/presenca/${token}`);
  });
  it("não duplica a barra quando o endereço já termina em barra", () => {
    expect(attendanceLinkUrl("https://outra-copia.lovable.app/", token)).toBe(`https://outra-copia.lovable.app/presenca/${token}`);
  });
});

describe("mensagem enviada com o link", () => {
  const url = `https://vttce2.lovable.app/presenca/a9375188-89d6-4f78-b766-53fb94c67a50`;
  const message = attendanceLinkMessage("Ana", "Dezembro 2026", url);

  it("apresenta o link como programação antecipada da presença", () => {
    expect(message).toContain("programar a presença mensal");
    expect(message).toContain("Este registro é feito antecipadamente");
    expect(message).toContain("os dias em que você estará presente");
    expect(message).not.toContain("esteve presente");
  });

  it("informa a competência e traz o link para colar no Teams ou e-mail", () => {
    expect(message).toContain("competência Dezembro 2026");
    expect(message).toContain(url);
    expect(message.startsWith("Olá, Ana!")).toBe(true);
  });
});