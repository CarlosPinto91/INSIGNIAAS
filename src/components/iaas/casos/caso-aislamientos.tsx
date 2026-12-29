"use client";

// ============================================================================
// CIERRE MVP — Aislamientos microbiológicos y etiqueta de posible remisión al
// INS (flujogramas 6, 7 y 8, Enterobacterales — verificados contra el PDF
// oficial del INS de marzo de 2026, docs/fuentes/). Ayuda de revisión con el
// LSP: NO es una orden de envío ni una confirmación de mecanismo de
// resistencia. La evaluación técnica y el registro de envío se mantienen
// SEPARADOS.
// ============================================================================

import { useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { FlaskConical, Info, Loader2, Plus, Send, TriangleAlert, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { DialogoMotivo } from "@/components/iaas/dialogo-motivo";
import { fetchAudit, leerError, useResponsableStore } from "@/hooks/cliente-audit";
import { fmtFecha, fmtFechaHora } from "@/components/iaas/shared";
import { MICROORGANISMOS, SERVICIOS, TIPOS_MUESTRA } from "@/lib/iaas/constants";
import {
  ANTIBIOTICOS_SUSCEPTIBILIDAD,
  ESTADOS_EVALUACION,
  MECANISMOS_CARBAPENEMASA,
  PRUEBAS_DOCUMENTADAS_OPCIONES,
} from "@/lib/iaas/remision-ins";
import {
  etiquetaInsCorta,
  type AislamientoCaso,
  type CasoDetalle,
  type PruebaAislamiento,
  type SusceptibilidadAislamiento,
} from "./tipos";

const SIN_VALOR = "__sin_valor__";

/** Badge de la etiqueta de evaluación de remisión al INS. */
export function BadgeEvaluacionIns({ estado, corto = false }: { estado: string; corto?: boolean }) {
  const texto = corto
    ? etiquetaInsCorta(estado)
    : (ESTADOS_EVALUACION.find((e) => e.value === estado)?.etiqueta ?? estado);
  if (estado === "POSIBLE_REMISION") {
    return (
      <Badge
        variant="outline"
        className="bg-amber-100 text-amber-900 border-amber-300 whitespace-nowrap"
      >
        <FlaskConical className="mr-1 h-3 w-3" aria-hidden />
        {texto}
      </Badge>
    );
  }
  if (estado === "EVALUACION_INCOMPLETA") {
    return (
      <Badge
        variant="outline"
        className="bg-zinc-100 text-zinc-700 border-zinc-300 whitespace-nowrap"
      >
        {texto}
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="bg-white text-zinc-500 border-zinc-200 whitespace-nowrap">
      {texto}
    </Badge>
  );
}

// ---------------------------------------------------------------------------
// Formulario de aislamiento (creación/edición)
// ---------------------------------------------------------------------------
interface FilaSusceptibilidad {
  antibiotico: string;
  resultado: "S" | "I" | "R" | "";
  cim: string;
}
interface FilaPrueba {
  prueba: string;
  resultado: "POSITIVO" | "NEGATIVO" | "";
  detalle: string;
}

interface FormularioAislamiento {
  microorganismo: string;
  metodoIdentificacion: string;
  tipoMuestra: string;
  fechaTomaMuestra: string;
  servicio: string;
  numeroAislamiento: string;
  susceptibilidad: FilaSusceptibilidad[];
  pruebas: FilaPrueba[];
  mecanismo: string;
  mecanismoOtro: string;
  conRemisionBrote: boolean;
  remisionMotivo: string;
  remisionEvidencia: string;
  remisionFuente: string;
  notas: string;
  motivo: string;
}

function formularioVacio(): FormularioAislamiento {
  return {
    microorganismo: "",
    metodoIdentificacion: "",
    tipoMuestra: "",
    fechaTomaMuestra: "",
    servicio: "",
    numeroAislamiento: "",
    susceptibilidad: [],
    pruebas: [],
    mecanismo: "",
    mecanismoOtro: "",
    conRemisionBrote: false,
    remisionMotivo: "",
    remisionEvidencia: "",
    remisionFuente: "",
    notas: "",
    motivo: "",
  };
}

/**
 * Compatibilidad de etiquetas: las pruebas registradas con la terminología v1
 * del motor se muestran con la etiqueta actual del documento (el motor
 * reconoce ambas al re-evaluar).
 */
const COMPAT_PRUEBAS: Record<string, string> = {
  "Sinergia con EDTA": "EDTA/SMA (inhibidor — metalobetalactamasa)",
  "Sinergia con ácido borónico": "APB (ácido fenilborónico — serina Clase A)",
  "mCIM (carbapenemasa inactivación modificada)":
    "mCIM (método modificado de inactivación de carbapenémicos)",
  "eCIM (EDTA-carbapenemasa inactivación modificada)": "eCIM (con EDTA — diferenciación de MBL)",
};

function formularioDesde(a: AislamientoCaso): FormularioAislamiento {
  const mecanismoNormalizado = (a.mecanismoResistencia ?? "").trim();
  const conocido = MECANISMOS_CARBAPENEMASA.find((m) => m === mecanismoNormalizado);
  return {
    microorganismo: a.microorganismo,
    metodoIdentificacion: a.metodoIdentificacion ?? "",
    tipoMuestra: a.tipoMuestra ?? "",
    fechaTomaMuestra: a.fechaTomaMuestra ? a.fechaTomaMuestra.slice(0, 10) : "",
    servicio: a.servicio ?? "",
    numeroAislamiento: a.numeroAislamiento ?? "",
    susceptibilidad: a.susceptibilidad.map((s) => ({
      antibiotico: s.antibiotico,
      resultado: s.resultado,
      cim: s.cim ?? "",
    })),
    pruebas: a.pruebasDocumentadas.map((p) => ({
      prueba: COMPAT_PRUEBAS[p.prueba] ?? p.prueba,
      resultado: p.resultado,
      detalle: p.detalle ?? "",
    })),
    mecanismo: conocido ? mecanismoNormalizado : mecanismoNormalizado ? "OTRO" : "",
    mecanismoOtro: conocido ? "" : mecanismoNormalizado,
    conRemisionBrote: !!a.remisionPorBrote,
    remisionMotivo: a.remisionPorBrote?.motivo ?? "",
    remisionEvidencia: a.remisionPorBrote?.evidencia ?? "",
    remisionFuente: a.remisionPorBrote?.fuente ?? "",
    notas: a.notas ?? "",
    motivo: "",
  };
}

function DialogoAislamiento({
  abierto,
  casoId,
  inicial,
  idEdicion,
  onCerrar,
  onGuardado,
}: {
  abierto: boolean;
  casoId: string;
  inicial: FormularioAislamiento;
  idEdicion: string | null;
  onCerrar: () => void;
  onGuardado: () => void;
}) {
  const responsable = useResponsableStore((s) => s.responsable);
  const [f, setF] = useState<FormularioAislamiento>(inicial);
  const set = <K extends keyof FormularioAislamiento>(k: K, v: FormularioAislamiento[K]) =>
    setF((p) => ({ ...p, [k]: v }));

  const guardar = useMutation({
    mutationFn: async () => {
      const susceptibilidad: SusceptibilidadAislamiento[] = f.susceptibilidad
        .filter(
          (s): s is FilaSusceptibilidad & { resultado: "S" | "I" | "R" } =>
            !!s.antibiotico && !!s.resultado,
        )
        .map((s) => ({
          antibiotico: s.antibiotico,
          resultado: s.resultado,
          ...(s.cim.trim() ? { cim: s.cim.trim() } : {}),
        }));
      const pruebas: PruebaAislamiento[] = f.pruebas
        .filter(
          (p): p is FilaPrueba & { resultado: "POSITIVO" | "NEGATIVO" } =>
            !!p.prueba && !!p.resultado,
        )
        .map((p) => ({
          prueba: p.prueba,
          resultado: p.resultado,
          ...(p.detalle.trim() ? { detalle: p.detalle.trim() } : {}),
        }));
      const body = {
        casoId,
        microorganismo: f.microorganismo.trim(),
        metodoIdentificacion: f.metodoIdentificacion.trim() || null,
        tipoMuestra: f.tipoMuestra || null,
        fechaTomaMuestra: f.fechaTomaMuestra || null,
        servicio: f.servicio || null,
        numeroAislamiento: f.numeroAislamiento.trim() || null,
        susceptibilidad,
        pruebasDocumentadas: pruebas,
        mecanismoResistencia:
          f.mecanismo === "OTRO"
            ? f.mecanismoOtro.trim() || null
            : f.mecanismo
              ? f.mecanismo
              : null,
        remisionPorBrote:
          f.conRemisionBrote && f.remisionMotivo.trim()
            ? {
                motivo: f.remisionMotivo.trim(),
                ...(f.remisionEvidencia.trim() ? { evidencia: f.remisionEvidencia.trim() } : {}),
                ...(f.remisionFuente.trim() ? { fuente: f.remisionFuente.trim() } : {}),
              }
            : null,
        notas: f.notas.trim() || null,
      };
      const r = await fetchAudit(
        idEdicion ? `/api/aislamientos/${idEdicion}` : "/api/aislamientos",
        idEdicion ? "PUT" : "POST",
        {
          responsable,
          motivo: f.motivo.trim(),
          body,
        },
      );
      if (!r.ok) throw new Error(await leerError(r));
      return r.json();
    },
    onSuccess: () => {
      toast.success("Aislamiento guardado", {
        description:
          "La evaluación se recalculó con las reglas versionadas (flujogramas 6, 7 y 8 del INS).",
      });
      onGuardado();
      onCerrar();
    },
    onError: (e: Error) =>
      toast.error("No se pudo guardar el aislamiento", { description: e.message }),
  });

  const faltan: string[] = [];
  if (f.microorganismo.trim() === "") faltan.push("identificar el microorganismo");
  if (f.motivo.trim().length < 5)
    faltan.push("el motivo del registro (mínimo 5 caracteres, queda en la auditoría)");
  const valido = faltan.length === 0;

  const renderCamposSusceptibilidad = () => (
    <div className="grid gap-2">
      <div className="flex items-center justify-between">
        <Label className="text-sm font-semibold">
          Antibiograma (S/I/R reportado por el laboratorio)
        </Label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9"
          onClick={() =>
            setF((p) => ({
              ...p,
              susceptibilidad: [...p.susceptibilidad, { antibiotico: "", resultado: "", cim: "" }],
            }))
          }
        >
          <Plus className="mr-1 h-3.5 w-3.5" aria-hidden /> Agregar resultado
        </Button>
      </div>
      {f.susceptibilidad.length === 0 && (
        <p className="text-xs text-muted-foreground">
          Sin resultados registrados. La evaluación quedará incompleta si faltan los carbapenémicos.
        </p>
      )}
      {f.susceptibilidad.map((s, i) => (
        <div key={i} className="grid grid-cols-[1fr_90px_90px_40px] gap-2 items-center">
          <Select
            value={s.antibiotico || SIN_VALOR}
            onValueChange={(v) =>
              setF((p) => ({
                ...p,
                susceptibilidad: p.susceptibilidad.map((x, j) =>
                  j === i ? { ...x, antibiotico: v === SIN_VALOR ? "" : v } : x,
                ),
              }))
            }
          >
            <SelectTrigger className="w-full" aria-label={`Antibiótico ${i + 1}`}>
              <SelectValue placeholder="Antibiótico" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_VALOR}>— Seleccionar —</SelectItem>
              {ANTIBIOTICOS_SUSCEPTIBILIDAD.map((a) => (
                <SelectItem key={a} value={a}>
                  {a}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={s.resultado || SIN_VALOR}
            onValueChange={(v) =>
              setF((p) => ({
                ...p,
                susceptibilidad: p.susceptibilidad.map((x, j) =>
                  j === i
                    ? {
                        ...x,
                        resultado: (v === SIN_VALOR ? "" : v) as FilaSusceptibilidad["resultado"],
                      }
                    : x,
                ),
              }))
            }
          >
            <SelectTrigger className="w-full" aria-label={`Resultado ${i + 1}`}>
              <SelectValue placeholder="S/I/R" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_VALOR}>—</SelectItem>
              <SelectItem value="S">S</SelectItem>
              <SelectItem value="I">I</SelectItem>
              <SelectItem value="R">R</SelectItem>
            </SelectContent>
          </Select>
          <Input
            value={s.cim}
            onChange={(e) =>
              setF((p) => ({
                ...p,
                susceptibilidad: p.susceptibilidad.map((x, j) =>
                  j === i ? { ...x, cim: e.target.value } : x,
                ),
              }))
            }
            placeholder="CIM"
            aria-label={`CIM ${i + 1}`}
            className="h-9"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9 text-muted-foreground"
            onClick={() =>
              setF((p) => ({ ...p, susceptibilidad: p.susceptibilidad.filter((_, j) => j !== i) }))
            }
            aria-label={`Quitar antibiótico ${i + 1}`}
          >
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      ))}
      <p className="text-xs text-muted-foreground">
        S/I/R procede del laboratorio; el sistema NO convierte CIM a categoría clínica.
      </p>
    </div>
  );

  const renderCamposPruebas = () => (
    <div className="grid gap-2">
      <div className="flex items-center justify-between">
        <Label className="text-sm font-semibold">
          Pruebas documentadas (EDTA/SMA, APB, BLEE, moleculares o fenotípicas)
        </Label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9"
          onClick={() =>
            setF((p) => ({
              ...p,
              pruebas: [...p.pruebas, { prueba: "", resultado: "", detalle: "" }],
            }))
          }
        >
          <Plus className="mr-1 h-3.5 w-3.5" aria-hidden /> Agregar prueba
        </Button>
      </div>
      {f.pruebas.map((p, i) => (
        <div key={i} className="grid grid-cols-[1fr_120px_1fr_40px] gap-2 items-center">
          <Select
            value={p.prueba || SIN_VALOR}
            onValueChange={(v) =>
              setF((q) => ({
                ...q,
                pruebas: q.pruebas.map((x, j) =>
                  j === i ? { ...x, prueba: v === SIN_VALOR ? "" : v } : x,
                ),
              }))
            }
          >
            <SelectTrigger className="w-full" aria-label={`Prueba ${i + 1}`}>
              <SelectValue placeholder="Prueba" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_VALOR}>— Seleccionar —</SelectItem>
              {PRUEBAS_DOCUMENTADAS_OPCIONES.map((o) => (
                <SelectItem key={o} value={o}>
                  {o}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={p.resultado || SIN_VALOR}
            onValueChange={(v) =>
              setF((q) => ({
                ...q,
                pruebas: q.pruebas.map((x, j) =>
                  j === i
                    ? { ...x, resultado: (v === SIN_VALOR ? "" : v) as FilaPrueba["resultado"] }
                    : x,
                ),
              }))
            }
          >
            <SelectTrigger className="w-full" aria-label={`Resultado de la prueba ${i + 1}`}>
              <SelectValue placeholder="Resultado" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_VALOR}>—</SelectItem>
              <SelectItem value="POSITIVO">POSITIVO</SelectItem>
              <SelectItem value="NEGATIVO">NEGATIVO</SelectItem>
            </SelectContent>
          </Select>
          <Input
            value={p.detalle}
            onChange={(e) =>
              setF((q) => ({
                ...q,
                pruebas: q.pruebas.map((x, j) => (j === i ? { ...x, detalle: e.target.value } : x)),
              }))
            }
            placeholder="Detalle"
            aria-label={`Detalle de la prueba ${i + 1}`}
            className="h-9"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9 text-muted-foreground"
            onClick={() => setF((q) => ({ ...q, pruebas: q.pruebas.filter((_, j) => j !== i) }))}
            aria-label={`Quitar prueba ${i + 1}`}
          >
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      ))}
    </div>
  );

  const renderAcciones = () => (
    <DialogFooter className="gap-2">
      <Button
        variant="outline"
        onClick={onCerrar}
        disabled={guardar.isPending}
        className="min-h-11"
      >
        Cancelar
      </Button>
      <Button
        onClick={() => guardar.mutate()}
        disabled={!valido || guardar.isPending}
        className="bg-teal-600 hover:bg-teal-700 min-h-11"
        title={valido ? undefined : `Para guardar falta: ${faltan.join(" · ")}`}
      >
        {guardar.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
        Guardar aislamiento
      </Button>
      {!valido && (
        <p
          role="status"
          aria-live="polite"
          className="w-full sm:w-auto sm:text-right text-xs text-amber-700"
        >
          Para guardar falta: {faltan.join(" · ")}.
        </p>
      )}
    </DialogFooter>
  );

  return (
    <Dialog
      open={abierto}
      onOpenChange={(o) => {
        if (!o && !guardar.isPending) onCerrar();
      }}
    >
      <DialogContent className="sm:max-w-3xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-teal-700" aria-hidden />
            Aislamiento microbiológico y evaluación de remisión al INS
          </DialogTitle>
          <DialogDescription>
            Datos que exigen las reglas de los flujogramas 6, 7 y 8 (Enterobacterales) del documento
            del INS de marzo de 2026, verificado contra el PDF oficial. La etiqueta resultante es
            una ayuda de revisión con el Laboratorio de Salud Pública: no es una orden de envío.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="aisl-micro">Microorganismo identificado *</Label>
              <Input
                id="aisl-micro"
                list="datalist-micro"
                value={f.microorganismo}
                onChange={(e) => set("microorganismo", e.target.value)}
                placeholder="Klebsiella pneumoniae"
              />
              <datalist id="datalist-micro">
                {MICROORGANISMOS.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="aisl-metodo">Método de identificación</Label>
              <Input
                id="aisl-metodo"
                value={f.metodoIdentificacion}
                onChange={(e) => set("metodoIdentificacion", e.target.value)}
                placeholder="Sistema automatizado, MALDI-TOF, manual…"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="aisl-muestra">Muestra</Label>
              <Select
                value={f.tipoMuestra || SIN_VALOR}
                onValueChange={(v) => set("tipoMuestra", v === SIN_VALOR ? "" : v)}
              >
                <SelectTrigger id="aisl-muestra" className="w-full" aria-label="Muestra">
                  <SelectValue placeholder="Seleccionar muestra" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SIN_VALOR}>— Sin especificar —</SelectItem>
                  {TIPOS_MUESTRA.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="aisl-fecha">Fecha de toma de la muestra</Label>
              <Input
                id="aisl-fecha"
                type="date"
                value={f.fechaTomaMuestra}
                onChange={(e) => set("fechaTomaMuestra", e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="aisl-servicio">Servicio donde se recuperó</Label>
              <Select
                value={f.servicio || SIN_VALOR}
                onValueChange={(v) => set("servicio", v === SIN_VALOR ? "" : v)}
              >
                <SelectTrigger
                  id="aisl-servicio"
                  className="w-full"
                  aria-label="Servicio donde se recuperó el aislamiento"
                >
                  <SelectValue placeholder="Seleccionar servicio" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SIN_VALOR}>— Sin especificar —</SelectItem>
                  {SERVICIOS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="aisl-num">Localizador del aislamiento</Label>
              <Input
                id="aisl-num"
                value={f.numeroAislamiento}
                onChange={(e) => set("numeroAislamiento", e.target.value)}
                placeholder="HEM-2026-0910-14"
              />
            </div>
          </div>

          <Separator />

          {/* Susceptibilidad S/I/R */}
          {renderCamposSusceptibilidad()}

          <Separator />

          {/* Pruebas documentadas */}
          {renderCamposPruebas()}

          <Separator />

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="aisl-mec">Mecanismo documentado (concreto)</Label>
              <Select
                value={f.mecanismo || SIN_VALOR}
                onValueChange={(v) => set("mecanismo", v === SIN_VALOR ? "" : v)}
              >
                <SelectTrigger
                  id="aisl-mec"
                  className="w-full"
                  aria-label="Mecanismo de resistencia documentado"
                >
                  <SelectValue placeholder="Seleccionar mecanismo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SIN_VALOR}>— Sin asignar —</SelectItem>
                  {MECANISMOS_CARBAPENEMASA.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                  <SelectItem value="OTRO">Otro (especificar)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {f.mecanismo === "OTRO" && (
              <div className="grid gap-1.5">
                <Label htmlFor="aisl-mec-otro">Especifique el mecanismo</Label>
                <Input
                  id="aisl-mec-otro"
                  value={f.mecanismoOtro}
                  onChange={(e) => set("mecanismoOtro", e.target.value)}
                />
              </div>
            )}
          </div>

          {/* Remisión por investigación de brote (manual, distinta de resistencia) */}
          <div className="rounded-md border border-amber-200 bg-amber-50/60 p-3 grid gap-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="aisl-switch-brote" className="text-sm">
                Registrar remisión por investigación de brote
              </Label>
              <Switch
                id="aisl-switch-brote"
                checked={f.conRemisionBrote}
                onCheckedChange={(v) => set("conRemisionBrote", v)}
                aria-label="Registrar remisión por investigación de brote"
              />
            </div>
            <p className="text-xs text-amber-800">
              La falta de un criterio de resistencia NO descarta una remisión por brote: regístrela
              aquí con evidencia y fuente. Asignar un caso al expediente NO lo confirma
              automáticamente.
            </p>
            {f.conRemisionBrote && (
              <div className="grid gap-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="aisl-rb-motivo">Motivo *</Label>
                  <Textarea
                    id="aisl-rb-motivo"
                    rows={2}
                    value={f.remisionMotivo}
                    onChange={(e) => set("remisionMotivo", e.target.value)}
                    placeholder="Aislamiento vinculado al expediente del brote por investigación de campo"
                  />
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label htmlFor="aisl-rb-ev">Evidencia</Label>
                    <Input
                      id="aisl-rb-ev"
                      value={f.remisionEvidencia}
                      onChange={(e) => set("remisionEvidencia", e.target.value)}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="aisl-rb-fu">Fuente</Label>
                    <Input
                      id="aisl-rb-fu"
                      value={f.remisionFuente}
                      onChange={(e) => set("remisionFuente", e.target.value)}
                      placeholder="Protocolo INS 2024…"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="aisl-notas">Notas</Label>
            <Textarea
              id="aisl-notas"
              rows={2}
              value={f.notas}
              onChange={(e) => set("notas", e.target.value)}
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="aisl-motivo">
              Motivo del registro *{" "}
              <span className="font-normal text-muted-foreground">
                (mínimo 5 caracteres — queda en la auditoría del expediente)
              </span>
            </Label>
            <Textarea
              id="aisl-motivo"
              rows={2}
              value={f.motivo}
              onChange={(e) => set("motivo", e.target.value)}
              placeholder="Razón del registro o del cambio (queda en la auditoría del expediente)"
              aria-invalid={f.motivo.trim().length > 0 && f.motivo.trim().length < 5}
              className={
                f.motivo.trim().length > 0 && f.motivo.trim().length < 5
                  ? "border-amber-400 focus-visible:ring-amber-400"
                  : ""
              }
            />
          </div>
        </div>

        {renderAcciones()}
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Sección principal del caso
// ---------------------------------------------------------------------------
export function CasoAislamientos({ caso, onCambio }: { caso: CasoDetalle; onCambio: () => void }) {
  const responsable = useResponsableStore((s) => s.responsable);
  const [dialogoAbierto, setDialogoAbierto] = useState(false);
  const [formulario, setFormulario] = useState<FormularioAislamiento>(formularioVacio());
  const [envioPara, setEnvioPara] = useState<AislamientoCaso | null>(null);
  const [remisionBrotePara, setRemisionBrotePara] = useState<AislamientoCaso | null>(null);
  const [eliminarPara, setEliminarPara] = useState<AislamientoCaso | null>(null);

  // Formularios auxiliares
  const [envioResponsable, setEnvioResponsable] = useState("");
  const [envioDestino, setEnvioDestino] = useState(
    "Laboratorio de Salud Pública departamental/distrital",
  );
  const [envioNotas, setEnvioNotas] = useState("");
  const [envioMotivo, setEnvioMotivo] = useState("");
  const [rbMotivo, setRbMotivo] = useState("");
  const [rbEvidencia, setRbEvidencia] = useState("");
  const [rbFuente, setRbFuente] = useState("");

  const aislamientos = caso.aislamientos ?? [];
  const [idEdicion, setIdEdicion] = useState<string | null>(null);

  const abrirCrear = () => {
    setIdEdicion(null);
    setFormulario(formularioVacio());
    setDialogoAbierto(true);
  };
  const abrirEditar = (a: AislamientoCaso) => {
    setIdEdicion(a.id);
    setFormulario(formularioDesde(a));
    setDialogoAbierto(true);
  };

  const registrarEnvio = useMutation({
    mutationFn: async () => {
      const r = await fetchAudit(`/api/aislamientos/${envioPara!.id}`, "PUT", {
        responsable,
        motivo: envioMotivo.trim(),
        body: {
          registroEnvio: {
            ...(envioResponsable.trim() ? { responsable: envioResponsable.trim() } : {}),
            destino: envioDestino.trim() || null,
            ...(envioNotas.trim() ? { notas: envioNotas.trim() } : {}),
          },
        },
      });
      if (!r.ok) throw new Error(await leerError(r));
      return r.json();
    },
    onSuccess: () => {
      toast.success("Envío registrado", {
        description:
          "La evaluación técnica no cambió: identificar un candidato no significa que fue enviado.",
      });
      setEnvioPara(null);
      onCambio();
    },
    onError: (e: Error) => toast.error("No se pudo registrar el envío", { description: e.message }),
  });

  const registrarRemisionBrote = useMutation({
    mutationFn: async () => {
      const r = await fetchAudit(`/api/aislamientos/${remisionBrotePara!.id}`, "PUT", {
        responsable,
        motivo: rbMotivo.trim(),
        body: {
          remisionPorBrote: rbMotivo.trim()
            ? {
                motivo: rbMotivo.trim(),
                ...(rbEvidencia.trim() ? { evidencia: rbEvidencia.trim() } : {}),
                ...(rbFuente.trim() ? { fuente: rbFuente.trim() } : {}),
              }
            : null,
        },
      });
      if (!r.ok) throw new Error(await leerError(r));
      return r.json();
    },
    onSuccess: () => {
      toast.success("Remisión por investigación de brote registrada", {
        description:
          "Motivo manual con evidencia y fuente, distinto de los criterios de resistencia.",
      });
      setRemisionBrotePara(null);
      onCambio();
    },
    onError: (e: Error) =>
      toast.error("No se pudo registrar la remisión por brote", { description: e.message }),
  });

  const eliminar = useMutation({
    mutationFn: async (motivo: string) => {
      const r = await fetchAudit(`/api/aislamientos/${eliminarPara!.id}`, "DELETE", {
        responsable,
        motivo,
      });
      if (!r.ok) throw new Error(await leerError(r));
      return r.json();
    },
    onSuccess: () => {
      toast.success("Aislamiento eliminado", {
        description: "El evento queda en la auditoría del expediente.",
      });
      setEliminarPara(null);
      onCambio();
    },
    onError: (e: Error) => toast.error("No se pudo eliminar", { description: e.message }),
  });

  const orden = useMemo(
    () => [...aislamientos].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "")),
    [aislamientos],
  );

  const renderTrazabilidad = (a: (typeof orden)[number]) => (
    <>
      {a.remisionPorBrote && (
        <p className="text-xs text-amber-800">
          Remisión por investigación de brote: {a.remisionPorBrote.motivo}
          {a.remisionPorBrote.fuente ? ` (fuente: ${a.remisionPorBrote.fuente})` : ""}
        </p>
      )}
      {a.registroEnvio && (
        <p className="text-xs text-emerald-700">
          Envío registrado: {a.registroEnvio.destino ?? "destino sin especificar"}
          {a.registroEnvio.fecha ? ` · ${fmtFechaHora(a.registroEnvio.fecha)}` : ""}
          {a.registroEnvio.responsable ? ` · ${a.registroEnvio.responsable}` : ""}
        </p>
      )}

      <p className="text-xs text-zinc-400">
        Reglas {a.versionReglas ?? "—"} · evaluado por {a.evaluadoPor ?? "—"}
        {a.evaluadoEn ? ` · ${fmtFechaHora(a.evaluadoEn)}` : ""}
      </p>
    </>
  );

  const renderListaAislamientos = () => (
    <div className="grid gap-3">
      {orden.map((a) => (
        <Card key={a.id} className="overflow-hidden">
          <CardContent className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-sm">{a.microorganismo}</span>
                  <BadgeEvaluacionIns estado={a.estadoEvaluacion} />
                  {a.remisionPorBrote && (
                    <Badge
                      variant="outline"
                      className="bg-amber-50 text-amber-800 border-amber-300 whitespace-nowrap"
                    >
                      Remisión por investigación de brote
                    </Badge>
                  )}
                  {a.registroEnvio && (
                    <Badge
                      variant="outline"
                      className="bg-emerald-50 text-emerald-800 border-emerald-300 whitespace-nowrap"
                    >
                      <Send className="mr-1 h-3 w-3" aria-hidden />
                      Envío registrado
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {[
                    a.numeroAislamiento,
                    a.tipoMuestra,
                    a.fechaTomaMuestra ? `Toma: ${fmtFecha(a.fechaTomaMuestra)}` : null,
                    a.servicio,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Sin datos de muestra"}
                </p>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="min-h-11 px-2"
                    aria-label={`Acciones del aislamiento ${a.microorganismo}`}
                  >
                    Acciones
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => abrirEditar(a)}>Editar</DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => {
                      setEnvioResponsable("");
                      setEnvioDestino("Laboratorio de Salud Pública departamental/distrital");
                      setEnvioNotas("");
                      setEnvioMotivo("");
                      setEnvioPara(a);
                    }}
                  >
                    Registrar envío…
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => {
                      setRbMotivo(a.remisionPorBrote?.motivo ?? "");
                      setRbEvidencia(a.remisionPorBrote?.evidencia ?? "");
                      setRbFuente(a.remisionPorBrote?.fuente ?? "");
                      setRemisionBrotePara(a);
                    }}
                  >
                    Registrar remisión por brote…
                  </DropdownMenuItem>
                  <DropdownMenuItem variant="destructive" onClick={() => setEliminarPara(a)}>
                    Eliminar
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="mt-3 grid gap-2">
              {a.susceptibilidad.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {a.susceptibilidad.map((s, i) => (
                    <span
                      key={i}
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${
                        s.resultado === "R"
                          ? "border-rose-200 bg-rose-50 text-rose-800"
                          : s.resultado === "I"
                            ? "border-amber-200 bg-amber-50 text-amber-800"
                            : "border-emerald-200 bg-emerald-50 text-emerald-800"
                      }`}
                    >
                      {s.antibiotico}: <strong>{s.resultado}</strong>
                      {s.cim ? <span className="text-muted-foreground">({s.cim})</span> : null}
                    </span>
                  ))}
                </div>
              )}
              {a.pruebasDocumentadas.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {a.pruebasDocumentadas.map((p, i) => (
                    <span
                      key={i}
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${
                        p.resultado === "POSITIVO"
                          ? "border-amber-200 bg-amber-50 text-amber-800"
                          : "border-zinc-200 bg-zinc-50 text-zinc-600"
                      }`}
                    >
                      {p.prueba}: <strong>{p.resultado}</strong>
                      {p.detalle ? (
                        <span className="text-muted-foreground">({p.detalle})</span>
                      ) : null}
                    </span>
                  ))}
                </div>
              )}
              {a.mecanismoResistencia && (
                <p className="text-xs text-muted-foreground">
                  Mecanismo documentado: <strong>{a.mecanismoResistencia}</strong>
                </p>
              )}

              {a.estadoEvaluacion === "POSIBLE_REMISION" && a.reglasActivadas.length > 0 && (
                <div className="rounded-md bg-amber-50/70 border border-amber-200 p-2.5">
                  <p className="text-xs font-semibold text-amber-900 flex items-center gap-1">
                    <TriangleAlert className="h-3.5 w-3.5" aria-hidden /> Fundamento (revisar con
                    LSP)
                  </p>
                  <ul className="mt-1 grid gap-1">
                    {a.reglasActivadas.map((r, i) => (
                      <li key={i} className="text-xs text-amber-900/90">
                        <strong>
                          Flujograma {r.flujograma} · {r.reglaId}:
                        </strong>{" "}
                        {r.descripcion} — Evidencia: {r.evidencia}
                      </li>
                    ))}
                  </ul>
                  {a.advertencias.length > 0 && (
                    <ul className="mt-1.5 grid gap-0.5 border-t border-amber-200 pt-1.5">
                      {a.advertencias.map((w, i) => (
                        <li key={i} className="text-xs text-amber-800/90 flex gap-1">
                          <Info className="h-3 w-3 mt-0.5 shrink-0" aria-hidden /> {w}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {a.requisitosPendientes.length > 0 && (
                <div className="rounded-md bg-zinc-50 border border-zinc-200 p-2.5">
                  <p className="text-xs font-semibold text-zinc-700">
                    {a.estadoEvaluacion === "POSIBLE_REMISION"
                      ? "Para completar la clasificación"
                      : "Requisitos pendientes"}
                  </p>
                  <ul className="mt-1 grid gap-0.5">
                    {a.requisitosPendientes.map((r, i) => (
                      <li key={i} className="text-xs text-zinc-600">
                        • {r}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {renderTrazabilidad(a)}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );

  const renderDialogoEnvio = () => (
    <Dialog
      open={!!envioPara}
      onOpenChange={(o) => {
        if (!o && !registrarEnvio.isPending) setEnvioPara(null);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Send className="h-5 w-5 text-teal-700" aria-hidden />
            Registrar envío del aislamiento
          </DialogTitle>
          <DialogDescription>
            Registro del envío físico (separado de la evaluación técnica): registrar el envío NO
            cambia la etiqueta ni aprueba la remisión. La ruta institucional es UPGD → LSP
            departamental/distrital → INS.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="env-resp">Responsable del envío</Label>
            <Input
              id="env-resp"
              value={envioResponsable}
              onChange={(e) => setEnvioResponsable(e.target.value)}
              placeholder="Nombre de quien remite"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="env-dest">Destino</Label>
            <Input
              id="env-dest"
              value={envioDestino}
              onChange={(e) => setEnvioDestino(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="env-notas">Notas</Label>
            <Textarea
              id="env-notas"
              rows={2}
              value={envioNotas}
              onChange={(e) => setEnvioNotas(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="env-motivo">Motivo (auditoría) *</Label>
            <Textarea
              id="env-motivo"
              rows={2}
              value={envioMotivo}
              onChange={(e) => setEnvioMotivo(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={() => setEnvioPara(null)}
            disabled={registrarEnvio.isPending}
            className="min-h-11"
          >
            Cancelar
          </Button>
          <Button
            onClick={() => registrarEnvio.mutate()}
            disabled={envioMotivo.trim().length < 5 || registrarEnvio.isPending}
            className="bg-teal-600 hover:bg-teal-700 min-h-11"
            title={
              envioMotivo.trim().length < 5
                ? "Para registrar el envío falta el motivo (mínimo 5 caracteres, queda en la auditoría)"
                : undefined
            }
          >
            {registrarEnvio.isPending && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
            )}
            Registrar envío
          </Button>
          {envioMotivo.trim().length < 5 && (
            <p
              role="status"
              aria-live="polite"
              className="w-full sm:w-auto sm:text-right text-xs text-amber-700"
            >
              Para registrar el envío falta el motivo (mínimo 5 caracteres — queda en la auditoría).
            </p>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  const renderDialogoRetiro = () => (
    <Dialog
      open={!!remisionBrotePara}
      onOpenChange={(o) => {
        if (!o && !registrarRemisionBrote.isPending) setRemisionBrotePara(null);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Registrar remisión por investigación de brote</DialogTitle>
          <DialogDescription>
            Motivo manual con evidencia y fuente, distinto de los criterios de resistencia
            automatizados. Asignar el caso al expediente del brote NO lo confirma automáticamente.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="rb-motivo">Motivo *</Label>
            <Textarea
              id="rb-motivo"
              rows={2}
              value={rbMotivo}
              onChange={(e) => setRbMotivo(e.target.value)}
              placeholder="Aislamiento vinculado al expediente del brote por investigación de campo"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="rb-evid">Evidencia</Label>
            <Input
              id="rb-evid"
              value={rbEvidencia}
              onChange={(e) => setRbEvidencia(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="rb-fuente">Fuente</Label>
            <Input
              id="rb-fuente"
              value={rbFuente}
              onChange={(e) => setRbFuente(e.target.value)}
              placeholder="Protocolo INS 2024…"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Para retirar el motivo, deje el campo Motivo vacío y confirme (enviar vacío lo retira).
          </p>
        </div>
        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={() => setRemisionBrotePara(null)}
            disabled={registrarRemisionBrote.isPending}
            className="min-h-11"
          >
            Cancelar
          </Button>
          <Button
            onClick={() => registrarRemisionBrote.mutate()}
            disabled={registrarRemisionBrote.isPending}
            className="bg-teal-600 hover:bg-teal-700 min-h-11"
          >
            {registrarRemisionBrote.isPending && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
            )}
            Guardar motivo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  return (
    <section aria-label="Aislamientos microbiológicos y etiqueta de posible remisión al INS">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-teal-900">
            <FlaskConical className="h-4 w-4" aria-hidden />
            Aislamientos microbiológicos · Etiqueta de posible remisión al INS
          </h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-2xl">
            Evaluación determinista versionada (flujogramas 6, 7 y 8, Enterobacterales) del
            documento del INS de marzo de 2026, verificado contra el PDF oficial. Es una ayuda de
            revisión con el LSP: <strong>no es una orden de envío</strong>
            ni una confirmación de mecanismo. La falta de criterio de resistencia no descarta una
            remisión por investigación de brote.
          </p>
        </div>
        <Button onClick={abrirCrear} className="bg-teal-600 hover:bg-teal-700 min-h-11 shrink-0">
          <Plus className="mr-1 h-4 w-4" aria-hidden />
          Registrar aislamiento
        </Button>
      </div>

      {orden.length === 0 ? (
        <div className="rounded-md border border-dashed border-zinc-300 p-4 text-sm text-muted-foreground">
          Sin aislamientos registrados para este caso. Registre la identificación, la muestra, el
          servicio y los resultados de susceptibilidad para evaluar la posible remisión al INS.
        </div>
      ) : (
        renderListaAislamientos()
      )}

      {/* Dialog principal (creación/edición) — la clave remonta y resetea el estado */}
      {dialogoAbierto && (
        <DialogoAislamiento
          key={idEdicion ?? "nuevo"}
          abierto
          casoId={caso.id}
          inicial={formulario}
          idEdicion={idEdicion}
          onCerrar={() => setDialogoAbierto(false)}
          onGuardado={onCambio}
        />
      )}

      {/* Dialog: registro de envío */}
      {renderDialogoEnvio()}

      {/* Dialog: remisión por investigación de brote */}
      {renderDialogoRetiro()}

      {/* Eliminación con motivo (baja trazable) */}
      <DialogoMotivo
        open={!!eliminarPara}
        onOpenChange={(o) => {
          if (!o) setEliminarPara(null);
        }}
        titulo="¿Por qué elimina este aislamiento?"
        descripcion="El evento queda registrado en la auditoría del expediente. Esta acción no se puede deshacer."
        textoBoton="Eliminar aislamiento"
        tonoBoton="destructive"
        cargando={eliminar.isPending}
        onConfirmar={(motivo) => eliminar.mutate(motivo)}
      />
    </section>
  );
}
