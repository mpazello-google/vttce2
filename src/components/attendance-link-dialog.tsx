import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Link2Off, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { attendanceLinkMessage, attendanceLinkUrl } from "@/lib/attendance-link-schema";

export function AttendanceLinkDialog({ intern, yearMonth, monthLabel, onClose }: {
  intern: { id: string; name: string }; yearMonth: string; monthLabel: string; onClose: () => void;
}) {
  const qc = useQueryClient();
  const key = ["attendance-link", intern.id, yearMonth];
  const link = useQuery({ queryKey: key, retry: false, queryFn: async () => {
    const read = () => supabase.from("attendance_links").select("id,token").eq("intern_id", intern.id).eq("year_month", yearMonth).maybeSingle();
    const existing = await read();
    if (existing.error) throw existing.error;
    if (existing.data) return existing.data;
    const created = await supabase.from("attendance_links").upsert({ intern_id: intern.id, year_month: yearMonth }, { onConflict: "intern_id,year_month", ignoreDuplicates: true });
    if (created.error) throw created.error;
    const result = await read();
    if (result.error) throw result.error;
    if (!result.data) throw new Error("Não foi possível gerar o link.");
    return result.data;
  } });
  const url = link.data ? attendanceLinkUrl(window.location.origin, link.data.token) : "";
  const message = attendanceLinkMessage(intern.name, monthLabel, url);
  const revoke = useMutation({ mutationFn: async () => {
    if (!link.data) return;
    const result = await supabase.from("attendance_links").delete().eq("id", link.data.id);
    if (result.error) throw result.error;
  }, onSuccess: () => { onClose(); qc.removeQueries({ queryKey: key }); toast.success("Link revogado."); }, onError: () => toast.error("Não foi possível revogar o link.") });
  async function copy() {
    try { await navigator.clipboard.writeText(message); toast.success("Mensagem e link copiados."); }
    catch { toast.error("Selecione e copie a mensagem abaixo."); }
  }
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>Link de presença</DialogTitle>
        <DialogDescription>{intern.name} · {monthLabel}</DialogDescription>
      </DialogHeader>
      {link.isPending ? <p role="status">Preparando link…</p> : link.isError ? <div className="space-y-2"><p role="alert">Não foi possível preparar o link.</p><Button variant="outline" onClick={() => link.refetch()}><RefreshCw /> Tentar novamente</Button></div> : link.data ? <div className="space-y-3">
        <div className="space-y-2"><div className="flex items-center justify-between gap-2"><Label htmlFor="attendance-message">Mensagem com link</Label><Button size="icon" variant="outline" disabled={revoke.isPending} aria-label="Copiar mensagem e link" title="Copiar mensagem e link" onClick={copy}><Copy /></Button></div><Textarea id="attendance-message" className="h-64 resize-none break-words text-sm" value={message} readOnly onFocus={(event) => event.target.select()} /></div>
        <Button variant="outline" disabled={revoke.isPending} onClick={() => { if (confirm("Revogar este link? Ele deixará de permitir o preenchimento.")) revoke.mutate(); }}><Link2Off /> Revogar link</Button>
      </div> : null}
    </DialogContent>
  </Dialog>;
}