import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { linkTokenSchema } from "@/lib/attendance-link-schema";
import { readLinkAttendance, writeLinkAttendance } from "@/lib/attendance-links.functions";
import { canRegisterAttendance, daysInMonth } from "@/lib/vale-transporte";

const linkQuery = (token: string) => queryOptions({
  queryKey: ["public-attendance", token],
  queryFn: () => linkTokenSchema.safeParse({ token }).success ? readLinkAttendance({ data: { token } }) : Promise.resolve(null),
  staleTime: 0,
  retry: false,
});

export const Route = createFileRoute("/presenca/$token")({
  head: () => ({ meta: [
    { title: "Programação mensal de presença — Tribunal de Contas" },
    { name: "description", content: "Programação individual de presença de estagiário no mês autorizado." },
    { property: "og:title", content: "Programação mensal de presença — Tribunal de Contas" },
    { property: "og:description", content: "Programação individual de presença no mês autorizado." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow, noarchive" },
    { name: "referrer", content: "no-referrer" },
  ] }),
  loader: async ({ params, context }) => { await context.queryClient.ensureQueryData(linkQuery(params.token)); },
  component: AttendancePage,
  errorComponent: () => <main className="mx-auto max-w-lg px-6 py-16"><h1 className="font-serif text-2xl">Não foi possível abrir a programação</h1><p className="mt-4 text-muted-foreground">Tente novamente ou solicite um novo link ao responsável.</p></main>,
});

function AttendancePage() {
  const { token } = Route.useParams();
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(linkQuery(token));
  const save = useServerFn(writeLinkAttendance);
  const mutation = useMutation({
    mutationFn: (input: { day: number; present: boolean }) => save({ data: { token, ...input } }),
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["public-attendance", token] }); toast.success("Programação salva."); },
    onError: () => { toast.error("Não foi possível salvar. Confira se o link está ativo e o dia é útil."); qc.invalidateQueries({ queryKey: ["public-attendance", token] }); },
  });
  if (!data) return <main className="mx-auto max-w-lg px-6 py-16"><h1 className="font-serif text-2xl">Link inválido ou revogado</h1><p className="mt-4 text-muted-foreground">Solicite um novo link ao responsável pelo controle de presença.</p></main>;
  const year = Number(data.yearMonth.slice(0, 4));
  const month = Number(data.yearMonth.slice(5, 7)) - 1;
  const monthLabel = new Date(year, month, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const firstWeekday = new Date(year, month, 1).getDay();
  return <div className="min-h-screen bg-background">
    <header className="bg-primary text-primary-foreground"><div className="mx-auto max-w-2xl px-6 py-6"><p className="text-sm opacity-80">Tribunal de Contas</p><h1 className="mt-1 font-serif text-2xl">Programação de presença</h1></div></header>
    <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <div className="mb-6 space-y-2"><h2 className="break-words font-serif text-2xl">{data.name}</h2><p className="text-lg capitalize">{monthLabel}</p><p className="text-sm text-muted-foreground">{data.presentDays.length} dias programados</p></div>
      <div className="grid grid-cols-7 gap-1 sm:gap-2">
        {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((label) => <div key={label} className="py-2 text-center text-xs font-semibold text-muted-foreground">{label}</div>)}
        {Array.from({ length: firstWeekday }, (_, index) => <div key={`empty-${index}`} />)}
        {Array.from({ length: daysInMonth(year, month) }, (_, index) => index + 1).map((day) => {
          const present = data.presentDays.includes(day);
          const useful = canRegisterAttendance(day, data.businessDays);
          return <Button key={day} variant="outline" aria-label={`Dia ${day}`} aria-pressed={present} title={!useful ? present ? "Remover presença anterior" : "Dia não útil" : undefined} disabled={mutation.isPending || (!useful && !present)} onClick={() => mutation.mutate({ day, present: !present })} className={`relative aspect-square h-auto w-full flex-col gap-1 rounded-sm p-0 text-base ${present ? "border-primary bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground" : !useful ? "bg-muted text-muted-foreground" : "bg-card"}`}>
            {day}{present && <Check className="size-4" />}
          </Button>;
        })}
      </div>
      <p role="status" aria-live="polite" className="mt-5 min-h-6 text-sm text-muted-foreground">{mutation.isPending ? "Salvando…" : mutation.isSuccess ? "Programação salva." : ""}</p>
    </main>
  </div>;
}