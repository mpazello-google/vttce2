import { describe, expect, it } from "vitest";
import { normalizeInternEmail } from "../lib/intern-email";

describe("e-mail do estagiário", () => {
  it("preserva o e-mail informado sem espaços nas pontas", () => {
    expect(normalizeInternEmail("  estagiario@example.com  ")).toBe("estagiario@example.com");
  });

  it("permite cadastro sem e-mail", () => {
    expect(normalizeInternEmail("  ")).toBeNull();
  });
});