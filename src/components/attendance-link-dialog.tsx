import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Link, Link2Off } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { attendanceLinkUrl } from "@/lib/attendance-link-schema";

export function AttendanceLinkDialog({ intern, yearMonth, monthLabel, onClose }: {
  intern: { id: string; name: string }; yearMonth: string; monthLabel: string; onClose: () => void;
}) {
  const qc = useQueryClient();
  const key = ["attendance-link", intern.id, yearMonth];
  const link = useQuery({ queryKey: key, queryFn: async () => {
    const result = await supabase.from("attendance_links").select("id,token").eq("intern_id", intern.id).eq("year_month", yearMonth).maybeSingle();
    if (result.error) throw result.error;
    return result.data;
  } });
  const url = link.data ? attendanceLinkUrl(window.location.origin, link.data.token) : "";
  const generate = useMutation({ mutationFn: async () => {
    const result = await supabase.from("attendance_links").upsert({ intern_id: intern.id, year_month: yearMonth }, { onConflict: "intern_id,year_month", ignoreDuplicates: true });
    if (result.error) throw result.error;
  }, onSuccess: () => qc.invalidateQueries({ queryKey: key }), onError: () => toast.error("Não foi possível gerar o link.") });
  const revoke = useMutation({ mutationFn: async () => {
    if (!link.data) return;
    const result = await supabase.from("attendance_links").delete().eq("id", link.data.id);
    if (result.error) throw result.error;
  }, onSuccess: () => { qc.setQueryData(key, null); toast.success("Link revogado."); }, onError: () => toast.error("Não foi possível revogar o link.") });
  async function copy() {
    try { await navigator.clipboard.writeText(url); toast.success("Link copiado."); }
    catch { toast.error("Selecione e copie o endereço do link."); }
  }
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>Link de presença</DialogTitle>
        <DialogDescription>{intern.name} · {monthLabel}</DialogDescription>
      </DialogHeader>
      <p className="text-sm text-muted-foreground">Quem receber este link poderá alterar somente as presenças deste estagiário neste mês, sem login. Compartilhe apenas com o estagiário.</p>
      {link.isPending ? <p role="status">Carregando…</p> : link.isError ? <p role="alert">Não foi possível consultar o link.</p> : link.data ? <div className="space-y-4">
        <div className="space-y-2"><Label htmlFor="attendance-url">Link exclusivo</Label><div className="flex gap-2"><Input id="attendance-url" value={url} readOnly onFocus={(event) => event.target.select()} /><Button size="icon" variant="outline" aria-label="Copiar link" title="Copiar link" onClick={copy}><Copy /></Button></div></div>
        <Button variant="outline" disabled={revoke.isPending} onClick={() => { if (confirm("Revogar este link? Ele deixará de permitir o preenchimento.")) revoke.mutate(); }}><Link2Off /> Revogar link</Button>
      </div> : <Button disabled={generate.isPending} onClick={() => generate.mutate()}><Link /> Gerar link exclusivo</Button>}
    </DialogContent>
  </Dialog>;
}