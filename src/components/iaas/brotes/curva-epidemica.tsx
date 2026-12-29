"use client";

// Curva epidémica del brote: histograma por fecha de inicio de síntomas
// (infectados y colonizados apilados). Protocolo INS, sección 4.2.
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Info } from "lucide-react";
import { Card, CardContent } from "@/components/ui/controles";
import { EmptyState, fmtFecha } from "@/components/iaas/shared";
import type { PuntoCurvaEpidemica } from "./tipos";

/** Detalle honesto de la curva: casos graficados y excluidos por motivo (GET /api/brotes/[id]) */
export interface DetalleCurvaEpidemica {
  graficados: number;
  excluidosSinFecha: number;
  excluidosClasificacion: number;
  desde: string | null;
  hasta: string | null;
}

interface TooltipPersonalizadoProps {
  active?: boolean;
  payload?: { value?: number | string; dataKey?: string }[];
  etiqueta?: string;
}

function TooltipCurva({ active, payload, etiqueta }: TooltipPersonalizadoProps) {
  if (!active || !payload || payload.length === 0) return null;
  const infectados = Number(payload.find((p) => p.dataKey === "infectados")?.value ?? 0);
  const colonizados = Number(payload.find((p) => p.dataKey === "colonizados")?.value ?? 0);
  return (
    <div className="rounded-lg border bg-white px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-foreground mb-1">{etiqueta}</p>
      <p className="text-rose-700">Infectados: {infectados}</p>
      <p className="text-teal-700">Colonizados: {colonizados}</p>
      <p className="text-muted-foreground mt-1 border-t pt-1">
        Total del día: {infectados + colonizados}
      </p>
    </div>
  );
}

/** Nota honesta: cuántos casos se graficaron y por cuántos se excluyó (solo términos con valor > 0) */
function construirNotaCurva(
  graficados: number,
  excluidosSinFecha: number,
  excluidosClasificacion: number,
): string {
  const partes = [`${graficados} ${graficados === 1 ? "caso graficado" : "casos graficados"}`];
  if (excluidosSinFecha > 0)
    partes.push(
      `${excluidosSinFecha} sin fecha de inicio de síntomas (excluido${excluidosSinFecha === 1 ? "" : "s"})`,
    );
  if (excluidosClasificacion > 0)
    partes.push(
      `${excluidosClasificacion} con clasificación pendiente o desconocida (excluido${excluidosClasificacion === 1 ? "" : "s"})`,
    );
  return partes.join(" · ");
}

export default function CurvaEpidemica({
  curva,
  detalle,
}: {
  curva: PuntoCurvaEpidemica[];
  /** Detalle del API (curvaDetalle); si no llega se deriva de la serie sin exclusiones */
  detalle?: DetalleCurvaEpidemica;
}) {
  const totalInfectados = curva.reduce((a, p) => a + p.infectados, 0);
  const totalColonizados = curva.reduce((a, p) => a + p.colonizados, 0);
  const graficados = detalle?.graficados ?? totalInfectados + totalColonizados;
  const excluidosSinFecha = detalle?.excluidosSinFecha ?? 0;
  const excluidosClasificacion = detalle?.excluidosClasificacion ?? 0;

  if (curva.length === 0) {
    // Distinguir los dos motivos de exclusión antes de decir que "no hay fechas"
    const motivos: string[] = [];
    if (excluidosSinFecha > 0)
      motivos.push(
        `${excluidosSinFecha} ${excluidosSinFecha === 1 ? "caso sin" : "casos sin"} fecha de inicio de síntomas`,
      );
    if (excluidosClasificacion > 0)
      motivos.push(
        `${excluidosClasificacion} ${excluidosClasificacion === 1 ? "caso con" : "casos con"} clasificación pendiente o desconocida`,
      );
    return (
      <EmptyState
        titulo={
          motivos.length > 0
            ? "No es posible construir la curva epidémica"
            : "No hay fechas de inicio de síntomas registradas"
        }
        descripcion={
          motivos.length > 0
            ? `Ningún caso del brote puede graficarse: ${motivos.join(" y ")}. Complete la fecha de inicio de síntomas y la clasificación de los casos (pestaña Casos) para generar la curva.`
            : "Complete la fecha de inicio de síntomas en los casos del brote (pestaña Casos) para generar la curva epidémica."
        }
      />
    );
  }

  const primerDia = curva[0];
  const ultimoDia = curva[curva.length - 1];
  const duracionDias = Math.max(curva.length - 1, 0);

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <div>
              <p className="text-sm font-semibold">Curva epidémica</p>
              <p className="text-xs text-muted-foreground">Casos por fecha de inicio de síntomas</p>
            </div>
            {/* Leyenda personalizada */}
            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-600" aria-hidden="true" />{" "}
                Infectados
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-teal-600" aria-hidden="true" />{" "}
                Colonizados
              </span>
            </div>
          </div>
          <div className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={curva} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                <XAxis
                  dataKey="etiqueta"
                  tick={{ fontSize: 11 }}
                  stroke="#78716c"
                  minTickGap={14}
                  interval="preserveStartEnd"
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} stroke="#78716c" />
                <Tooltip content={<TooltipCurva />} cursor={{ fill: "rgba(13, 148, 136, 0.06)" }} />
                <Bar dataKey="infectados" stackId="a" fill="#e11d48" name="Infectados" />
                <Bar dataKey="colonizados" stackId="a" fill="#0d9488" name="Colonizados" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-muted-foreground mt-3 leading-relaxed">
            Curva epidémica por fecha de inicio de síntomas. Gráfico tipo histograma según protocolo
            INS (infectados en rojo, colonizados en azul-verde). Los días sin casos también se
            grafican desde el caso índice.
          </p>
        </CardContent>
      </Card>

      {/* Mini resumen */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-lg border bg-card p-3">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Primer caso</p>
          <p className="text-sm font-semibold mt-1">{fmtFecha(primerDia.fecha)}</p>
        </div>
        <div className="rounded-lg border bg-card p-3">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Último caso</p>
          <p className="text-sm font-semibold mt-1">{fmtFecha(ultimoDia.fecha)}</p>
        </div>
        <div className="rounded-lg border bg-card p-3">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Duración</p>
          <p className="text-sm font-semibold mt-1">
            {duracionDias} {duracionDias === 1 ? "día" : "días"}
          </p>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        {totalInfectados} {totalInfectados === 1 ? "infectado" : "infectados"} y {totalColonizados}{" "}
        {totalColonizados === 1 ? "colonizado" : "colonizados"} con fecha de síntomas en el periodo
        graficado.
      </p>
      {/* Nota honesta de la curva: graficados y excluidos por motivo */}
      <p className="text-xs text-zinc-500 flex items-start gap-1.5">
        <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
        <span>{construirNotaCurva(graficados, excluidosSinFecha, excluidosClasificacion)}.</span>
      </p>
    </div>
  );
}
