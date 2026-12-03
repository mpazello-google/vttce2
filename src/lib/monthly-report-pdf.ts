import { brl } from "@/lib/vale-transporte";
import type { MonthlyReport } from "@/lib/monthly-report";

export async function downloadMonthlyReport(report: MonthlyReport, yearMonth: string, monthLabel: string, businessDayCount: number) {
  if (report.rows.length === 0) throw new Error("Selecione ao menos um estagiário.");
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ orientation: "landscape" });
  const emittedAt = new Date().toLocaleString("pt-BR");
  doc.setProperties({ title: `Relatório mensal de estagiários — ${monthLabel}`, subject: "Presença e vale-transporte", author: "Tribunal de Contas" });
  autoTable(doc, {
    startY: 43,
    margin: { top: 43, bottom: 18, left: 14, right: 14 },
    theme: "plain",
    styles: { font: "helvetica", fontSize: 9, cellPadding: 3, overflow: "linebreak", lineWidth: 0.15 },
    headStyles: { fontStyle: "bold" },
    columnStyles: { 0: { cellWidth: 62 }, 1: { cellWidth: 27 }, 2: { cellWidth: 77 }, 3: { halign: "right", cellWidth: 27 }, 4: { halign: "right", cellWidth: 35 }, 5: { halign: "right", cellWidth: 41 } },
    head: [["Estagiário", "Matrícula", "Dias de presença", "Presenças", "Valor diário", "Total VT"]],
    body: report.rows.map((row) => [row.name, row.registration ?? "—", row.presentDays.join(", ") || "—", String(row.count), brl(row.daily_fare), brl(row.total)]),
    foot: [["TOTAL", "", "", String(report.totalDays), "", brl(report.totalFare)]],
    showFoot: "lastPage",
    footStyles: { fontStyle: "bold" },
    willDrawPage: () => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text("TRIBUNAL DE CONTAS", 14, 14);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(17);
      doc.text("Relatório mensal de estagiários", 14, 23);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text(`Competência: ${monthLabel}  |  Dias úteis: ${businessDayCount}  |  Estagiários: ${report.rows.length}`, 14, 32);
    },
  });
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(`Emitido em ${emittedAt}`, 14, doc.internal.pageSize.getHeight() - 9);
    doc.text(`Página ${page} de ${pages}`, doc.internal.pageSize.getWidth() - 14, doc.internal.pageSize.getHeight() - 9, { align: "right" });
  }
  doc.save(`relatorio-estagiarios-${yearMonth}.pdf`);
}