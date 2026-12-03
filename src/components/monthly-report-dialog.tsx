import { useState } from "react";
import { FileDown, LoaderCircle, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { buildMonthlyReport, type ReportIntern } from "@/lib/monthly-report";
import { downloadMonthlyReport } from "@/lib/monthly-report-pdf";
import { brl } from "@/lib/vale-transporte";

type Props = {
  interns: ReportIntern[];
  attendance: ReadonlySet<string>;
  year: number;
  month: number;
  monthLabel: string;
  businessDayCount: number;
  ready: boolean;
  onClose: () => void;
};

export function MonthlyReportDialog({ interns, attendance, year, month, monthLabel, businessDayCount, ready, onClose }: Props) {
  const [selectedIds, setSelectedIds] = useState(() => new Set(interns.map((intern) => intern.id)));
  const [search, setSearch] = useState("");
  const [emitting, setEmitting] = useState(false);
  const report = buildMonthlyReport(interns, selectedIds, attendance, year, month);
  const allSelected = interns.length > 0 && report.rows.length === interns.length;
  const searchText = search.trim().toLocaleLowerCase("pt-BR");
  const visible = interns.filter((intern) => `${intern.name} ${intern.registration ?? ""}`.toLocaleLowerCase("pt-BR").includes(searchText));
  const toggle = (id: string, checked: boolean) => setSelectedIds((current) => {
    const next = new Set(current);
    if (checked) next.add(id); else next.delete(id);
    return next;
  });

  async function emit() {
    if (!ready || emitting || report.rows.length === 0) return;
    setEmitting(true);
    try {
      await downloadMonthlyReport(report, `${year}-${String(month + 1).padStart(2, "0")}`, monthLabel, businessDayCount);
      toast.success("Relatório mensal emitido em PDF.");
    } catch {
      toast.error("Não foi possível emitir o relatório. Tente novamente.");
    } finally {
      setEmitting(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-serif text-xl">Relatório mensal</DialogTitle>
          <DialogDescription>{monthLabel} · Presença e vale-transporte</DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" />
          <Input aria-label="Buscar estagiário no relatório" placeholder="Buscar nome ou matrícula" className="pl-9" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>

        <div>
          <div className="flex items-center justify-between gap-3 border-b pb-3">
            <label className="flex cursor-pointer items-center gap-3 text-sm font-medium">
              <Checkbox aria-label="Selecionar todos os estagiários" checked={allSelected ? true : report.rows.length > 0 ? "indeterminate" : false} disabled={emitting || interns.length === 0} onCheckedChange={(checked) => setSelectedIds(checked === true ? new Set(interns.map((intern) => intern.id)) : new Set())} />
              Todos os estagiários
            </label>
            <span className="shrink-0 text-xs text-muted-foreground">{report.rows.length} de {interns.length}</span>
          </div>
          <div className="max-h-[34dvh] overflow-y-auto">
            {visible.map((intern) => (
              <label key={intern.id} className="flex cursor-pointer items-center gap-3 border-b py-3 pr-2">
                <Checkbox aria-label={`Incluir ${intern.name} no relatório`} checked={selectedIds.has(intern.id)} disabled={emitting} onCheckedChange={(checked) => toggle(intern.id, checked === true)} />
                <div className="min-w-0 flex-1">
                  <div className="break-words text-sm font-medium">{intern.name}</div>
                  <div className="text-xs text-muted-foreground">{intern.registration ? `Mat. ${intern.registration}` : "Sem matrícula"}</div>
                </div>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{brl(intern.daily_fare)}/dia</span>
              </label>
            ))}
            {visible.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">{interns.length === 0 ? "Nenhum estagiário cadastrado." : "Nenhum estagiário encontrado."}</p>}
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-4 border-t pt-4" aria-live="polite">
          <div><dt className="text-xs text-muted-foreground">Presenças selecionadas</dt><dd className="mt-1 text-xl tabular-nums">{report.totalDays}</dd></div>
          <div className="text-right"><dt className="text-xs text-muted-foreground">Total de vale-transporte</dt><dd className="mt-1 font-serif text-xl tabular-nums">{brl(report.totalFare)}</dd></div>
        </dl>
        {!ready && <p role="status" className="text-sm text-muted-foreground">Aguardando a atualização das presenças…</p>}

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button disabled={!ready || report.rows.length === 0 || emitting} onClick={emit}>
            {emitting ? <LoaderCircle className="animate-spin" /> : <FileDown />}
            {emitting ? "Emitindo…" : "Emitir PDF"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}