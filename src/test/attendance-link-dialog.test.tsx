import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AttendanceLinkDialog } from "@/components/attendance-link-dialog";

const mocks = vi.hoisted(() => ({ read: vi.fn(), upsert: vi.fn(), remove: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({
    select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: mocks.read }) }) }),
    upsert: mocks.upsert,
    delete: () => ({ eq: mocks.remove }),
  }) },
}));

const existing = { id: "link-id", token: "a9375188-89d6-4f78-b766-53fb94c67a50" };
function openDialog() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><AttendanceLinkDialog intern={{ id: "intern-id", name: "Ana" }} yearMonth="2026-12" monthLabel="Dezembro 2026" onClose={() => {}} /></QueryClientProvider>);
}

afterEach(() => { cleanup(); vi.resetAllMocks(); });

describe("preparação automática do link mensal", () => {
  it("reutiliza o link existente sem criar outro", async () => {
    mocks.read.mockResolvedValue({ data: existing, error: null });
    openDialog();
    await screen.findByRole("button", { name: "Copiar mensagem e link" });
    expect(mocks.upsert).not.toHaveBeenCalled();
    expect(mocks.read).toHaveBeenCalledTimes(1);
  });

  it("cria automaticamente para o estagiário e competência selecionados quando não há link", async () => {
    mocks.read.mockResolvedValueOnce({ data: null, error: null }).mockResolvedValueOnce({ data: existing, error: null });
    mocks.upsert.mockResolvedValue({ error: null });
    openDialog();
    await screen.findByRole("button", { name: "Copiar mensagem e link" });
    expect(mocks.upsert).toHaveBeenCalledExactlyOnceWith({ intern_id: "intern-id", year_month: "2026-12" }, { onConflict: "intern_id,year_month", ignoreDuplicates: true });
    expect(mocks.read).toHaveBeenCalledTimes(2);
  });

  it("não cria um link quando a consulta falha", async () => {
    mocks.read.mockResolvedValue({ data: null, error: new Error("offline") });
    openDialog();
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(mocks.upsert).not.toHaveBeenCalled();
    expect(mocks.read).toHaveBeenCalledTimes(1);
  });
});