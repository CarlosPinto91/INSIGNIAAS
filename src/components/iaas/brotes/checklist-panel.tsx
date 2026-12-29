"use client";

// Panel de los 14 componentes de la investigación de brotes (sección 4.2 del
// protocolo INS 2024). Checkbox con actualización optimista + notas por componente.
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, Loader2, Save } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { COMPONENTES_INVESTIGACION } from "@/lib/iaas/constants";
import { fmtFechaHora } from "@/components/iaas/shared";
import { leerConfirmacion, fetchAudit, useResponsableStore } from "@/hooks/cliente-audit";
import type { BroteDetalle, ChecklistItem } from "./tipos";

export default function ChecklistPanel({
  broteId,
  items,
}: {
  broteId: string;
  items: ChecklistItem[];
}) {
  const qc = useQueryClient();
  const { responsable } = useResponsableStore();
  const [notas, setNotas] = useState<Record<string, string>>({});
  const [guardandoNota, setGuardandoNota] = useState<string | null>(null);

  const clave = ["brote", broteId] as const;

  /** Actualización optimista del check de un componente (no sensible: sin motivo) */
  const toggle = useMutation({
    mutationFn: async (item: ChecklistItem) => {
      const r = await fetchAudit(`/api/checklist/${item.id}`, "PUT", {
        responsable,
        body: { completado: !item.completado },
      });
      return leerConfirmacion(r);
    },
    onMutate: async (item) => {
      await qc.cancelQueries({ queryKey: clave });
      const prev = qc.getQueryData<BroteDetalle>(clave);
      if (prev) {
        qc.setQueryData<BroteDetalle>(clave, {
          ...prev,
          checklist: prev.checklist.map((c) =>
            c.id === item.id
              ? {
                  ...c,
                  completado: !c.completado,
                  fechaCompletado: !c.completado ? new Date().toISOString() : null,
                }
              : c,
          ),
        });
      }
      return { prev };
    },
    onError: (e: Error, _item, ctx) => {
      if (ctx?.prev) qc.setQueryData(clave, ctx.prev);
      toast.error(e.message);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: clave }),
  });

  const guardarNota = useMutation({
    mutationFn: async ({ item, texto }: { item: ChecklistItem; texto: string }) => {
      const r = await fetchAudit(`/api/checklist/${item.id}`, "PUT", {
        responsable,
        body: { notas: texto },
      });
      return leerConfirmacion(r);
    },
    onSuccess: () => {
      toast.success("Nota del componente guardada");
      qc.invalidateQueries({ queryKey: clave });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const completados = items.filter((i) => i.completado).length;
  const total = COMPONENTES_INVESTIGACION.length;
  const pct = total > 0 ? Math.round((completados / total) * 100) : 0;

  const notaActual = (item: ChecklistItem) => notas[item.id] ?? item.notas ?? "";
  const notaModificada = (item: ChecklistItem) => notaActual(item) !== (item.notas ?? "");

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-center gap-3 flex-1">
              {completados === total ? (
                <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0" />
              ) : (
                <CheckCircle2 className="h-6 w-6 text-muted-foreground shrink-0" />
              )}
              <div className="flex-1">
                <p className="text-sm font-medium">
                  {completados} de {total} componentes completados
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Componentes de la investigación de brotes — protocolo INS 2024, sección 4.2
                </p>
              </div>
            </div>
            <span className="text-2xl font-semibold text-teal-800 tabular-nums">{pct}%</span>
          </div>
          <Progress value={pct} className="mt-3 h-2 bg-teal-100" />
        </CardContent>
      </Card>

      <div className="max-h-[540px] overflow-y-auto pr-1 space-y-3">
        {items.map((item) => {
          const meta = COMPONENTES_INVESTIGACION.find((c) => c.n === item.componente);
          if (!meta) return null;
          return (
            <Card
              key={item.id}
              className={`transition-colors ${item.completado ? "border-teal-300 bg-teal-50/40" : ""}`}
            >
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <Checkbox
                    checked={item.completado}
                    onCheckedChange={() => toggle.mutate(item)}
                    disabled={toggle.isPending && toggle.variables?.id === item.id}
                    className="mt-0.5"
                    aria-label={`Marcar componente ${meta.n}: ${meta.titulo}`}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span
                        className={`text-xs font-bold tabular-nums ${item.completado ? "text-teal-700" : "text-muted-foreground"}`}
                      >
                        {String(meta.n).padStart(2, "0")}
                      </span>
                      <p
                        className={`font-semibold text-sm ${item.completado ? "text-teal-900" : ""}`}
                      >
                        {meta.titulo}
                      </p>
                      {item.completado && item.fechaCompletado && (
                        <span className="text-xs text-muted-foreground">
                          Completado el {fmtFechaHora(item.fechaCompletado)}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                      {meta.desc}
                    </p>
                    <div className="mt-2 flex items-start gap-2">
                      <Textarea
                        rows={2}
                        value={notaActual(item)}
                        onChange={(e) => setNotas((n) => ({ ...n, [item.id]: e.target.value }))}
                        placeholder="Evidencias, hallazgos o notas de este componente (opcional)"
                        className="text-sm"
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-0.5 shrink-0 border-teal-200 text-teal-700 hover:bg-teal-50"
                        disabled={!notaModificada(item) || guardandoNota === item.id}
                        onClick={() => {
                          setGuardandoNota(item.id);
                          guardarNota.mutate(
                            { item, texto: notaActual(item) },
                            { onSettled: () => setGuardandoNota(null) },
                          );
                        }}
                      >
                        {guardandoNota === item.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Save className="h-4 w-4" />
                        )}
                        <span className="sr-only">Guardar nota del componente {meta.n}</span>
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
