"use client";

import type { ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Biohazard, FileText, Loader2, Stethoscope, User, UserPlus } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { labelDiagnosticoIaas, labelDispositivo, labelGrupoPoblacional } from "@/lib/iaas/constants";
import { useUiStore } from "@/lib/iaas/ui-store";
import { BadgeClasificacion, BadgeEstadoPaciente, fmtFecha, parseJsonArr } from "@/components/iaas/shared";
import { BadgeEvaluacionIns, CasoAislamientos } from "./caso-aislamientos";
import {
  etiquetaPeorEstado,
  labelClasificacionIaas,
  labelSexo,
  labelTipoDocumento,
  labelUnidadEdad,
  labelUdaClasificacion,
  nombrePaciente,
  type CasoDetalle,
} from "./tipos";

interface CasoDetalleProps {
  casoId: string | null;
  abierto: boolean;
  onCerrar: () => void;
}

/** Panel lateral de solo lectura con toda la caracterización del caso */
export function CasoDetallePanel({ casoId, abierto, onCerrar }: CasoDetalleProps) {
  const abrirBrote = useUiStore((s) => s.abrirBrote);
  const queryClient = useQueryClient();

  const { data: caso, isLoading } = useQuery<CasoDetalle>({
    queryKey: ["caso", casoId],
    enabled: abierto && !!casoId,
    queryFn: async () => {
      const r = await fetch(`/api/casos/${casoId}`);
      const data = await r.json().catch(() => null);
      if (!r.ok) throw new Error(data?.error ?? "No fue posible cargar el caso");
      return data;
    },
  });

  return (
    <Sheet open={abierto && !!casoId} onOpenChange={(o) => !o && onCerrar()}>
      <SheetContent side="right" className="w-full sm:max-w-2xl overflow-y-auto p-0">
        <SheetHeader className="p-5 pb-4 border-b bg-teal-50/40">
          {isLoading || !caso ? (
            <div className="space-y-2">
              {/* Título/descripción accesibles durante la carga (Radix exige
                  SheetTitle en SheetContent; visualmente ocultos). */}
              <SheetTitle className="sr-only">Cargando detalle del caso</SheetTitle>
              <SheetDescription className="sr-only">
                Cargando la información del caso, espere un momento.
              </SheetDescription>
              <Skeleton className="h-6 w-56" />
              <Skeleton className="h-4 w-40" />
            </div>
          ) : (
            <>
              <SheetTitle className="text-lg leading-tight pr-8">{nombrePaciente(caso)}</SheetTitle>
              <SheetDescription className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs">{caso.sivigilaId ? `Sistema de vigilancia ${caso.sivigilaId}` : "Sin ID del sistema de vigilancia"}</span>
                <BadgeClasificacion tipo={caso.tipoClasificacion} />
                <BadgeEstadoPaciente estado={caso.estadoPaciente} />
                {etiquetaPeorEstado(caso.aislamientos) && (
                  <BadgeEvaluacionIns estado={etiquetaPeorEstado(caso.aislamientos)!} />
                )}
                <Badge
                  variant="outline"
                  className={caso.fuente === "SIVIGILA" ? "bg-teal-50 text-teal-700 border-teal-300" : "bg-zinc-100 text-zinc-600 border-zinc-300"}
                >
                  {caso.fuente === "SIVIGILA" ? "Sistema de vigilancia" : "Manual"}
                </Badge>
              </SheetDescription>
              {caso.brote && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Badge className="bg-teal-600 hover:bg-teal-600 border-teal-600 text-white font-mono">{caso.brote.codigo}</Badge>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 border-teal-300 text-teal-700 hover:bg-teal-50 hover:text-teal-800"
                    onClick={() => {
                      abrirBrote(caso.brote!.id);
                      onCerrar();
                    }}
                  >
                    <Biohazard className="mr-1.5 h-3.5 w-3.5" /> Investigar brote
                  </Button>
                </div>
              )}
            </>
          )}
        </SheetHeader>

        <div className="p-5 space-y-6">
          {isLoading || !caso ? (
            <div className="space-y-3">
              {[...Array(8)].map((_, i) => (
                <Skeleton key={i} className="h-5" />
              ))}
            </div>
          ) : (
            <>
              <Seccion titulo="Datos del paciente" icono={<User className="h-4 w-4" />}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                  <Dato etiqueta="Nombres">{caso.nombres}</Dato>
                  <Dato etiqueta="Apellidos">{caso.apellidos ?? "—"}</Dato>
                  <Dato etiqueta="Documento">
                    {caso.numeroDocumento ? (
                      <span className="font-mono text-xs">
                        {caso.tipoDocumento ? `${caso.tipoDocumento} · ` : ""}
                        {caso.numeroDocumento}
                      </span>
                    ) : (
                      "—"
                    )}
                    {caso.tipoDocumento && (
                      <span className="block text-xs text-muted-foreground">{labelTipoDocumento(caso.tipoDocumento)}</span>
                    )}
                  </Dato>
                  <Dato etiqueta="Fecha de nacimiento">{fmtFecha(caso.fechaNacimiento)}</Dato>
                  <Dato etiqueta="Edad">
                    {caso.edad !== null ? `${caso.edad} ${labelUnidadEdad(caso.unidadEdad).toLowerCase()}` : "—"}
                  </Dato>
                  <Dato etiqueta="Sexo">{labelSexo(caso.sexo) || "—"}</Dato>
                  <Dato etiqueta="Grupo poblacional">{labelGrupoPoblacional(caso.grupoPoblacional) || "—"}</Dato>
                  <Dato etiqueta="Municipio de residencia">{caso.municipioResidencia ?? "—"}</Dato>
                </div>
              </Seccion>

              <Seccion titulo="Atención institucional" icono={<UserPlus className="h-4 w-4" />}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                  <Dato etiqueta="IPS">{caso.ips?.nombre ?? "—"}</Dato>
                  <Dato etiqueta="Municipio IPS">{caso.ips?.municipio ?? "—"}</Dato>
                  <Dato etiqueta="Servicio al diagnóstico">{caso.servicioDiagnostico ?? "—"}</Dato>
                  <Dato etiqueta="Servicio 48 h antes">{caso.servicio48h ?? "—"}</Dato>
                  <Dato etiqueta="Ingreso a la IPS">{fmtFecha(caso.fechaIngresoIps)}</Dato>
                  <Dato etiqueta="Ingreso al servicio">{fmtFecha(caso.fechaIngresoServicio)}</Dato>
                  <Dato etiqueta="Semana epidemiológica">
                    {caso.semanaEpidemiologica !== null ? `Semana ${caso.semanaEpidemiologica}` : "—"}
                  </Dato>
                  <Dato etiqueta="Fuente">{caso.fuente === "SIVIGILA" ? "Sistema de vigilancia" : "Manual"}</Dato>
                </div>
              </Seccion>

              <Seccion titulo="Información clínica" icono={<Stethoscope className="h-4 w-4" />}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                  <Dato etiqueta="Diagnóstico base">{caso.diagnosticoBase ?? "—"}</Dato>
                  <Dato etiqueta="Diagnóstico IAAS">{labelDiagnosticoIaas(caso.diagnosticoIaas) || "—"}</Dato>
                  <Dato etiqueta="Clasificación">
                    <span className="flex flex-wrap items-center gap-2">
                      <BadgeClasificacion tipo={caso.tipoClasificacion} />
                      {caso.clasificacionIaas && (
                        <Badge variant="outline" className="bg-zinc-50 text-zinc-600 border-zinc-200">
                          {labelClasificacionIaas(caso.clasificacionIaas)}
                        </Badge>
                      )}
                      {caso.esCasoIndice && (
                        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300">
                          Caso índice
                        </Badge>
                      )}
                      {caso.esCasoPrimario && (
                        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300">
                          Caso primario
                        </Badge>
                      )}
                    </span>
                  </Dato>
                  <Dato etiqueta="Inicio de síntomas">{fmtFecha(caso.fechaInicioSintomas)}</Dato>
                  <Dato etiqueta="Toma de muestra">{fmtFecha(caso.fechaTomaMuestra)}</Dato>
                  <Dato etiqueta="Tipo de muestra">{caso.tipoMuestra ?? "—"}</Dato>
                  <Dato etiqueta="Microorganismo">{caso.microorganismo ?? "—"}</Dato>
                  <Dato etiqueta="Perfil de resistencia">{caso.perfilResistencia ?? "—"}</Dato>
                  <Dato etiqueta="Dispositivos">
                    {parseJsonArr(caso.dispositivos).length > 0
                      ? parseJsonArr(caso.dispositivos).map((d) => labelDispositivo(d)).join(", ")
                      : "—"}
                  </Dato>
                  <Dato etiqueta="Comorbilidades">{caso.comorbilidades ?? "—"}</Dato>
                  <Dato etiqueta="Medicamentos comunes">{caso.medicamentosComunes ?? "—"}</Dato>
                  <Dato etiqueta="Antibióticos">{caso.antibioticos ?? "—"}</Dato>
                  <Dato etiqueta="Estado del paciente">
                    <BadgeEstadoPaciente estado={caso.estadoPaciente} />
                  </Dato>
                  {caso.estadoPaciente === "FALLECIDO" && (
                    <Dato etiqueta="Fecha de defunción">{fmtFecha(caso.fechaDefuncion)}</Dato>
                  )}
                  <Dato etiqueta="Notas" className="sm:col-span-2">
                    {caso.notas ?? "—"}
                  </Dato>
                </div>
              </Seccion>

              <Seccion titulo="Vinculación a brote" icono={<Biohazard className="h-4 w-4" />}>
                {caso.brote ? (
                  <div className="rounded-lg border border-teal-200 bg-teal-50/50 p-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-semibold text-teal-800">{caso.brote.codigo}</p>
                      <p className="text-xs text-muted-foreground">
                        {caso.brote.microorganismo ?? "Microorganismo en estudio"}
                        {caso.brote.ips?.nombre ? ` · ${caso.brote.ips.nombre}` : ""}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      className="bg-teal-600 hover:bg-teal-700"
                      onClick={() => {
                        abrirBrote(caso.brote!.id);
                        onCerrar();
                      }}
                    >
                      <Biohazard className="mr-1.5 h-3.5 w-3.5" /> Investigar brote
                    </Button>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Caso individual — aún no está vinculado a ningún brote en investigación.
                  </p>
                )}
              </Seccion>

              {caso.uda && (
                <>
                  <Separator />
                  <Seccion titulo="Unidad de Análisis de defunción (Anexo 4)" icono={<FileText className="h-4 w-4" />}>
                    <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-3 space-y-2">
                      <Badge variant="outline" className="bg-rose-100 text-rose-800 border-rose-300">
                        {labelUdaClasificacion(caso.uda.clasificacion)}
                      </Badge>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 pt-1">
                        <Dato etiqueta="Fecha de envío al INS">{fmtFecha(caso.uda.fechaEnvio)}</Dato>
                        <Dato etiqueta="Estado del envío">
                          {caso.uda.fechaEnvio ? "Enviada" : "Pendiente de envío"}
                        </Dato>
                      </div>
                    </div>
                  </Seccion>
                </>
              )}

              <Separator />
              <CasoAislamientos
                caso={caso}
                onCambio={() => queryClient.invalidateQueries({ queryKey: ["caso", caso.id] })}
              />
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ---------- Piezas internas ----------

function Seccion({ titulo, icono, children }: { titulo: string; icono: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={titulo} className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-teal-200 bg-teal-50 text-teal-700">
          {icono}
        </span>
        <h3 className="text-sm font-semibold text-foreground">{titulo}</h3>
      </div>
      {children}
    </section>
  );
}

function Dato({ etiqueta, className, children }: { etiqueta: string; className?: string; children: ReactNode }) {
  return (
    <div className={className}>
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{etiqueta}</p>
      <div className="text-sm text-foreground mt-0.5 break-words">{children}</div>
    </div>
  );
}

/** Indicador de carga compacto reutilizable dentro del panel */
export function DetalleCargando() {
  return (
    <div className="flex items-center justify-center p-10 text-muted-foreground">
      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Cargando caso…
    </div>
  );
}
