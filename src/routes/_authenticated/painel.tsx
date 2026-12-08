import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ChevronLeft, ChevronRight, LogOut, Trash2, CalendarCheck, Pencil, Link2, FileDown, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AttendanceLinkDialog } from "@/components/attendance-link-dialog";
import { MonthlyReportDialog } from "@/components/monthly-report-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { brl, businessDays, canRegisterAttendance, daysInMonth, isoDate, parseDailyFare, voucherTotal } from "@/lib/vale-transporte";
import { normalizeInternEmail } from "@/lib/intern-email";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { interpretBusinessDaysText } from "@/lib/business-days-ai.functions";

export const Route = createFileRoute("/_authenticated/painel")({
  head: () => ({
    meta: [
      { title: "Painel — Presença de Estagiários" },
      { name: "description", content: "Marque os dias de presença e veja o valor do vale-transporte por estagiário." },
      { property: "og:title", content: "Painel — Presença de Estagiários" },
      { property: "og:description", content: "Marque os dias de presença e veja o valor do vale-transporte." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Painel,
});

const MONTHS = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
const WD = ["D","S","T","Q","Q","S","S"];

type Intern = { id: string; name: string; registration: string | null; email: string | null; daily_fare: number };

function Painel() {
  const now = new Date();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const qc = useQueryClient();
  const navigate = useNavigate();
  const n = daysInMonth(ym.y, ym.m);
  const start = isoDate(ym.y, ym.m, 1);
  const end = isoDate(ym.y, ym.m, n);
  const ymKey = `${ym.y}-${String(ym.m + 1).padStart(2, "0")}`;
  const cal = useQuery({
    queryKey: ["bdays", ymKey],
    queryFn: async () => {
      const { data, error } = await supabase.from("month_business_days").select("days").eq("year_month", ymKey).maybeSingle();
      if (error) throw error;
      return data ? data.days : null;
    },
  });
  const customized = cal.data != null;
  const uteis = cal.data ?? businessDays(ym.y, ym.m);
  const saveDays = useMutation({
    mutationFn: async (days: number[] | null) => {
      const r = days === null
        ? await supabase.from("month_business_days").delete().eq("year_month", ymKey)
        : await supabase.from("month_business_days").upsert({ year_month: ymKey, days }, { onConflict: "user_id,year_month" });
      if (r.error) throw r.error;
    },
    onMutate: (days) => { qc.setQueryData(["bdays", ymKey], days); },
    onError: () => { toast.error("Não foi possível salvar os dias úteis."); qc.invalidateQueries({ queryKey: ["bdays", ymKey] }); },
  });
  const calendarReady = cal.isSuccess && !saveDays.isPending && !cal.isFetching;
  const toggleUtil = (d: number) => {
    const next = uteis.includes(d) ? uteis.filter((x) => x !== d) : [...uteis, d].sort((a, b) => a - b);
    saveDays.mutate(next);
  };

  const interpretFn = useServerFn(interpretBusinessDaysText);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiText, setAiText] = useState("");
  const [aiResult, setAiResult] = useState<{ days: number[]; explanation: string } | null>(null);
  const interpret = useMutation({
    mutationFn: () => interpretFn({ data: { text: aiText, year: ym.y, month: ym.m } }),
    onSuccess: (r) => { if (r.ok) setAiResult({ days: r.days, explanation: r.explanation }); else toast.error(r.error); },
    onError: () => toast.error("Não foi possível interpretar o texto agora."),
  });

  const interns = useQuery({
    queryKey: ["interns"],
    queryFn: async () => {
      const { data, error } = await supabase.from("interns").select("id,name,registration,email,daily_fare").order("name");
      if (error) throw error;
      return data.map((i) => ({ ...i, daily_fare: Number(i.daily_fare) })) as Intern[];
    },
  });
  const att = useQuery({
    queryKey: ["att", start],
    queryFn: async () => {
      const { data, error } = await supabase.from("attendances").select("intern_id,day").gte("day", start).lte("day", end);
      if (error) throw error;
      return new Set(data.map((a) => `${a.intern_id}|${a.day}`));
    },
  });

  const toggle = useMutation({
    mutationFn: async ({ internId, day, on }: { internId: string; day: string; on: boolean }) => {
      if (on && (!calendarReady || !canRegisterAttendance(Number(day.slice(-2)), uteis))) {
        throw new Error("Não é permitido cadastrar presença em dia não útil.");
      }
      const r = on
        ? await supabase.from("attendances").insert({ intern_id: internId, day })
        : await supabase.from("attendances").delete().eq("intern_id", internId).eq("day", day);
      if (r.error) throw r.error;
    },
    onMutate: ({ internId, day, on }) => {
      if (on && (!calendarReady || !canRegisterAttendance(Number(day.slice(-2)), uteis))) return;
      qc.setQueryData<Set<string>>(["att", start], (s) => {
        const next = new Set(s);
        if (on) next.add(`${internId}|${day}`); else next.delete(`${internId}|${day}`);
        return next;
      });
    },
    onError: () => { toast.error("Não foi possível salvar."); qc.invalidateQueries({ queryKey: ["att", start] }); },
  });

  const fillBusiness = useMutation({
    mutationFn: async (internId: string) => {
      if (!calendarReady) throw new Error("Aguarde o calendário de dias úteis.");
      const rows = uteis.map((d) => ({ intern_id: internId, day: isoDate(ym.y, ym.m, d) }));
      if (rows.length === 0) return;
      const { error } = await supabase.from("attendances").upsert(rows, { onConflict: "intern_id,day", ignoreDuplicates: true });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["att", start] }),
    onError: () => toast.error("Não foi possível marcar os dias úteis."),
  });

  const [form, setForm] = useState({ name: "", registration: "", email: "", fare: "" });
  const addIntern = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("interns").insert({
        name: form.name.trim(),
        registration: form.registration.trim() || null,
        email: normalizeInternEmail(form.email),
        daily_fare: parseDailyFare(form.fare),
      });
      if (error) throw error;
    },
    onSuccess: () => { setForm({ name: "", registration: "", email: "", fare: "" }); qc.invalidateQueries({ queryKey: ["interns"] }); toast.success("Estagiário cadastrado."); },
    onError: () => toast.error("Não foi possível cadastrar."),
  });
  const removeIntern = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("interns").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["interns"] }),
  });

  const [editing, setEditing] = useState<Intern | null>(null);
  const [linkIntern, setLinkIntern] = useState<Intern | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [editForm, setEditForm] = useState({ name: "", registration: "", email: "", fare: "" });
  const openEdit = (i: Intern) => {
    setEditing(i);
    setEditForm({ name: i.name, registration: i.registration ?? "", email: i.email ?? "", fare: i.daily_fare.toFixed(2).replace(".", ",") });
  };
  const saveIntern = useMutation({
    mutationFn: async () => {
      if (!editing) return;
      const { error } = await supabase
        .from("interns")
        .update({
          name: editForm.name.trim(),
          registration: editForm.registration.trim() || null,
          email: normalizeInternEmail(editForm.email),
          daily_fare: parseDailyFare(editForm.fare),
        })
        .eq("id", editing.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["interns"] });
      toast.success("Cadastro atualizado.");
      setEditing(null);
    },
    onError: () => toast.error("Não foi possível salvar o cadastro."),
  });

  async function signOut() {
    await qc.cancelQueries(); qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const shift = (d: number) => setYm(({ y, m }) => { const t = new Date(y, m + d, 1); return { y: t.getFullYear(), m: t.getMonth() }; });
  const set = att.data ?? new Set<string>();
  const list = interns.data ?? [];
  const rows = list.map((i) => {
    let count = 0;
    for (let d = 1; d <= n; d++) if (set.has(`${i.id}|${isoDate(ym.y, ym.m, d)}`)) count++;
    return { i, count, total: voucherTotal(count, i.daily_fare) };
  });
  const grand = rows.reduce((s, r) => s + r.total, 0);
  const reportReady = interns.isSuccess && att.isSuccess && calendarReady && !interns.isFetching && !att.isFetching && !toggle.isPending && !fillBusiness.isPending && !saveIntern.isPending && !removeIntern.isPending && !addIntern.isPending;

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-4 py-1.5">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase leading-none tracking-[0.2em] opacity-70">Tribunal de Contas</p>
            <h1 className="truncate font-serif text-lg leading-tight">Presença de Estagiários · Vale-Transporte</h1>
          </div>
          <Button size="sm" variant="ghost" className="shrink-0 text-primary-foreground hover:bg-white/10 hover:text-primary-foreground" onClick={signOut}>
            <LogOut /> Sair
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] space-y-3 px-4 py-3">
        <section className="grid gap-2 md:grid-cols-3">
          <Stat label="Competência" value={`${MONTHS[ym.m]} ${ym.y}`} />
          <Stat label="Dias úteis no mês" value={String(uteis.length)} />
          <Stat label="Total a pagar" value={brl(grand)} highlight />
        </section>

        <section className="border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-1.5">
            <div className="flex items-center gap-1.5">
              <Button size="icon" variant="outline" className="size-7" aria-label="Mês anterior" onClick={() => shift(-1)}><ChevronLeft /></Button>
              <h2 className="w-36 text-center font-serif text-base">{MONTHS[ym.m]} {ym.y}</h2>
              <Button size="icon" variant="outline" className="size-7" aria-label="Próximo mês" onClick={() => shift(1)}><ChevronRight /></Button>
            </div>
            <div className="flex items-center gap-1.5">
              <Button size="sm" variant="outline" onClick={() => { setAiResult(null); setAiOpen(true); }}><Sparkles /> Instruções do mês</Button>
              <Button size="sm" variant="outline" disabled={!reportReady || list.length === 0} onClick={() => setReportOpen(true)}><FileDown /> Relatório mensal</Button>
            </div>
          </div>

                      <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="text-xs text-muted-foreground">
                    <th className="sticky left-0 z-10 min-w-40 bg-card px-2 py-1 text-left font-semibold">Estagiário</th>
                    {Array.from({ length: n }, (_, k) => k + 1).map((d) => (
                      <th key={d} className={`px-0 py-1 text-center font-medium ${!uteis.includes(d) ? "bg-muted" : ""}`}>
                        <div>{WD[new Date(ym.y, ym.m, d).getDay()]}</div><div className="text-foreground">{d}</div>
                      </th>
                    ))}
                    <th className="px-1.5 py-1 text-right font-semibold">Dias</th>
                    <th className="px-1.5 py-1 text-right font-semibold">Valor VT</th>
                    <th className="w-8 px-0.5 py-1" />
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t bg-accent/10">
                    <td className="sticky left-0 z-10 bg-card px-2 py-1">
                      <div className="font-medium">Dias úteis</div>
                      <div className="text-xs text-muted-foreground">
                        {customized ? (
                          <button type="button" className="underline" onClick={() => saveDays.mutate(null)}>Restaurar padrão (seg–sex)</button>
                        ) : "Padrão: segunda a sexta"}
                      </div>
                      <button type="button" className="mt-0.5 inline-flex items-center gap-1 text-xs text-primary underline" onClick={() => { setAiResult(null); setAiOpen(true); }}>
                        <Sparkles className="size-3" /> Configurar por texto
                      </button>
                    </td>
                    {Array.from({ length: n }, (_, k) => k + 1).map((d) => {
                      const on = uteis.includes(d);
                      return (
                        <td key={d} className={`px-0 py-0.5 text-center ${!on ? "bg-muted" : ""}`}>
                          <button
                            type="button"
                            aria-label={`Dia útil ${d}`}
                            aria-pressed={on}
                            onClick={() => toggleUtil(d)}
                            className={`size-6 rounded-sm border text-[10px] font-semibold ${on ? "border-accent bg-accent text-foreground" : "border-border bg-background text-muted-foreground"}`}
                          >
                            {on ? "Ú" : "–"}
                          </button>
                        </td>
                      );
                    })}
                    <td className="px-3 text-right font-semibold tabular-nums">{uteis.length}</td>
                    <td colSpan={2} />
                  </tr>
                  {rows.map(({ i, count, total }) => (
                    <tr key={i.id} className="border-t">
                      <td className="sticky left-0 z-10 bg-card px-2 py-1">
                        <div className="font-medium">{i.name}</div>
                        <div className="text-xs text-muted-foreground">{i.registration ? `Mat. ${i.registration} · ` : ""}{brl(i.daily_fare)}/dia</div>
                      </td>
                      {Array.from({ length: n }, (_, k) => k + 1).map((d) => {
                        const day = isoDate(ym.y, ym.m, d);
                        const on = set.has(`${i.id}|${day}`);
                        const blocked = !canRegisterAttendance(d, uteis);
                        return (
                          <td key={d} className={`px-0 py-0.5 text-center ${!uteis.includes(d) ? "bg-muted" : ""}`}>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              aria-label={`${i.name} dia ${d}`}
                              aria-pressed={on}
                              disabled={toggle.isPending || !calendarReady || (blocked && !on)}
                              title={blocked ? (on ? "Remover presença registrada anteriormente" : "Dia não útil") : undefined}
                              onClick={() => toggle.mutate({ internId: i.id, day, on: !on })}
                              className={`size-6 rounded-sm border text-xs transition-colors ${on ? "border-primary bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground" : blocked ? "border-border bg-muted text-muted-foreground" : "border-border bg-background hover:border-primary"}`}
                            >
                              {on ? "✓" : ""}
                            </Button>
                          </td>
                        );
                      })}
                      <td className="px-1.5 py-1 text-right font-semibold tabular-nums">{count}</td>
                      <td className="px-1.5 py-1 text-right font-semibold tabular-nums">{brl(total)}</td>
                      <td className="px-0.5 py-1 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button size="icon" variant="ghost" className="size-6" title="Ações" aria-label={`Ações de ${i.name}`}>
                              <MoreHorizontal />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="min-w-52">
                            <DropdownMenuLabel>{i.name}</DropdownMenuLabel>
                            <DropdownMenuItem disabled={!calendarReady || fillBusiness.isPending || uteis.length === 0} onClick={() => fillBusiness.mutate(i.id)}>
                              <CalendarCheck /> Marcar dias úteis
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openEdit(i)}><Pencil /> Editar cadastro</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setLinkIntern(i)}><Link2 /> Link de presença</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-destructive focus:bg-destructive/10 focus:text-destructive" onClick={() => { if (confirm(`Remover ${i.name} e todas as presenças?`)) removeIntern.mutate(i.id); }}>
                              <Trash2 /> Remover estagiário
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
                {list.length === 0 && (<tbody><tr><td colSpan={n + 4} className="p-8 text-center text-muted-foreground">{interns.isLoading ? "Carregando…" : "Nenhum estagiário cadastrado. Use o formulário abaixo."}</td></tr></tbody>)}
                <tfoot>
                  <tr className="border-t-2 border-primary">
                    <td className="sticky left-0 bg-card px-2 py-1.5 font-serif text-base" colSpan={1}>Total do mês</td>
                    <td colSpan={n} />
                    <td className="px-1.5 py-1.5 text-right font-semibold tabular-nums">{rows.reduce((s, r) => s + r.count, 0)}</td>
                    <td className="px-1.5 py-1.5 text-right font-bold tabular-nums">{brl(grand)}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
        </section>

        <section className="border bg-card p-3">
          <h2 className="font-serif text-base">Cadastrar estagiário</h2>
          <form
            className="mt-2 grid gap-2 md:grid-cols-[1.5fr_0.8fr_1.5fr_1.2fr_auto] md:items-end"
            onSubmit={(e) => { e.preventDefault(); if (form.name.trim()) addIntern.mutate(); }}
          >
            <div className="space-y-1.5"><Label htmlFor="name">Nome</Label><Input id="name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="reg">Matrícula</Label><Input id="reg" value={form.registration} onChange={(e) => setForm({ ...form, registration: e.target.value })} /></div>
            <div className="min-w-0 space-y-1.5"><Label htmlFor="email">E-mail (opcional)</Label><Input id="email" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="fare">Valor diário (ida e volta)</Label><Input id="fare" inputMode="decimal" placeholder="10,60" value={form.fare} onChange={(e) => setForm({ ...form, fare: e.target.value })} /></div>
            <Button type="submit" disabled={addIntern.isPending}>Adicionar</Button>
          </form>
        </section>

        {linkIntern && <AttendanceLinkDialog key={`${linkIntern.id}-${ymKey}`} intern={linkIntern} yearMonth={ymKey} monthLabel={`${MONTHS[ym.m]} ${ym.y}`} onClose={() => setLinkIntern(null)} />}
        {reportOpen && <MonthlyReportDialog key={ymKey} interns={list} attendance={set} year={ym.y} month={ym.m} monthLabel={`${MONTHS[ym.m]} ${ym.y}`} businessDayCount={uteis.length} ready={reportReady} onClose={() => setReportOpen(false)} />}
        <Dialog open={aiOpen} onOpenChange={setAiOpen}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Configurar dias úteis por texto</DialogTitle>
              <DialogDescription>Competência {MONTHS[ym.m]} {ym.y}. Descreva feriados, recessos ou períodos de comparecimento; a IA monta o calendário.</DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor="ai-text">Instruções do mês</Label>
              <Textarea id="ai-text" rows={7} placeholder="Cole aqui as instruções do mês. Ex.: comparecimento presencial de 11 a 31 de janeiro; recesso de 01 a 10/01." value={aiText} onChange={(e) => { setAiText(e.target.value); setAiResult(null); }} />
            </div>
            {aiResult && (
              <div className="space-y-1 border bg-muted/40 p-2 text-sm">
                <p>{aiResult.explanation}</p>
                <p className="font-medium">{aiResult.days.length} dias úteis: {aiResult.days.join(", ") || "nenhum"}</p>
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={interpret.isPending || aiText.trim().length < 3} onClick={() => interpret.mutate()}>
                <Sparkles /> {interpret.isPending ? "Interpretando…" : "Interpretar"}
              </Button>
              <Button type="button" disabled={!aiResult} onClick={() => { if (aiResult) { saveDays.mutate(aiResult.days); setAiOpen(false); toast.success("Dias úteis aplicados."); } }}>Aplicar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Dialog open={editing !== null} onOpenChange={(open) => { if (!open) setEditing(null); }}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Editar estagiário</DialogTitle>
              <DialogDescription>Dados de {editing?.name}.</DialogDescription>
            </DialogHeader>
            <form
              className="space-y-4"
              onSubmit={(e) => { e.preventDefault(); if (editForm.name.trim()) saveIntern.mutate(); }}
            >
              <div className="space-y-1.5">
                <Label htmlFor="edit-name">Nome</Label>
                <Input id="edit-name" required value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-reg">Matrícula</Label>
                <Input id="edit-reg" value={editForm.registration} onChange={(e) => setEditForm({ ...editForm, registration: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-email">E-mail (opcional)</Label>
                <Input id="edit-email" type="email" autoComplete="email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-fare">Valor diário (ida e volta)</Label>
                <Input id="edit-fare" inputMode="decimal" placeholder="10,60" value={editForm.fare} onChange={(e) => setEditForm({ ...editForm, fare: e.target.value })} />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancelar</Button>
                <Button type="submit" disabled={saveIntern.isPending}>Salvar</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
}

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`border px-3 py-1.5 ${highlight ? "border-accent bg-accent/15" : "bg-card"}`}>
      <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-serif text-xl leading-tight tabular-nums">{value}</p>
    </div>
  );
}
