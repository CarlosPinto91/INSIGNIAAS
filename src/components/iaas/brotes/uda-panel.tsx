"use client";

// Panel de unidades de análisis (UDA) de casos fallecidos — Anexo 4 del
// protocolo. Plazo de envío al INS: 30 días desde la defunción.
import { actualizarCampo } from "../formularios";
import { cloneElement, isValidElement, useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Download, FileWarning, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { EmptyState, fmtFecha } from "@/components/iaas/shared";
import { DIAS_PLAZO_UDA } from "@/lib/iaas/constants";
import { DialogoMotivo } from "@/components/iaas/dialogo-motivo";
import {
  leerConfirmacion,
  bajaConAviso,
  fetchAudit,
  useResponsableStore,
} from "@/hooks/cliente-audit";
import { fechaInput, type BroteDetalle, type CasoBrote, type Uda } from "./tipos";

const CLASIFICACIONES_UDA = [
  {
    value: "ATRIBUIBLE",
    label: "Muerte atribuible",
    desc: "Muerte con infección por el microorganismo del brote establecida como causa de muerte: sin tratamiento instaurado o con tratamiento sin modulación del proceso infeccioso.",
    tono: "bg-rose-100 text-rose-800 border-rose-300",
  },
  {
    value: "NO_ATRIBUIBLE",
    label: "Muerte asociada, no atribuible",
    desc: "Muerte asociada a la infección pero no clasificada como atribuible.",
    tono: "bg-amber-50 text-amber-700 border-amber-300",
  },
  {
    value: "NO_ASOCIADA",
    label: "Muerte no asociada",
    desc: "Muerte sin infección del microorganismo del brote, colonización, o proceso infeccioso en resolución.",
    tono: "bg-zinc-100 text-zinc-700 border-zinc-300",
  },
];

interface FormState {
  clasificacion: string;
  cuadroClinico: string;
  fechaProbableExposicion: string;
  aislamientos: string;
  antibiograma: string;
  antibioticosDetalle: string;
  antibioticoInicio: string;
  antibioticoFin: string;
  envioAislamientoIns: boolean;
  causasDefuncion: string;
  analisis: string;
  fechaEnvio: string;
}

const VACIO: FormState = {
  clasificacion: "ATRIBUIBLE",
  cuadroClinico: "",
  fechaProbableExposicion: "",
  aislamientos: "",
  antibiograma: "",
  antibioticosDetalle: "",
  antibioticoInicio: "",
  antibioticoFin: "",
  envioAislamientoIns: false,
  causasDefuncion: "",
  analisis: "",
  fechaEnvio: "",
};

function desdeUda(uda: Uda): FormState {
  return {
    clasificacion: uda.clasificacion,
    cuadroClinico: uda.cuadroClinico ?? "",
    fechaProbableExposicion: fechaInput(uda.fechaProbableExposicion),
    aislamientos: uda.aislamientos ?? "",
    antibiograma: uda.antibiograma ?? "",
    antibioticosDetalle: uda.antibioticosDetalle ?? "",
    antibioticoInicio: fechaInput(uda.antibioticoInicio),
    antibioticoFin: fechaInput(uda.antibioticoFin),
    envioAislamientoIns: uda.envioAislamientoIns,
    causasDefuncion: uda.causasDefuncion ?? "",
    analisis: uda.analisis ?? "",
    fechaEnvio: fechaInput(uda.fechaEnvio),
  };
}

/** Días restantes del plazo de 30 días desde la defunción (negativo = vencido) */
function diasRestantesPlazo(fechaDefuncion: string | null): number | null {
  if (!fechaDefuncion) return null;
  const limite = new Date(fechaDefuncion);
  limite.setDate(limite.getDate() + DIAS_PLAZO_UDA);
  return Math.ceil((limite.getTime() - Date.now()) / 86400000);
}

function Campo({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
      <Label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        {label}
      </Label>
      {isValidElement(children)
        ? cloneElement(children as React.ReactElement<{ id?: string }>, { id })
        : children}
    </div>
  );
}

export default function UdaPanel({ brote }: { brote: BroteDetalle }) {
  const qc = useQueryClient();
  const { responsable } = useResponsableStore();
  const clave = ["brote", brote.id] as const;
  const fallecidos = brote.casos.filter((c) => c.estadoPaciente === "FALLECIDO");

  const [dialogoAbierto, setDialogoAbierto] = useState(false);
  const [casoActivo, setCasoActivo] = useState<CasoBrote | null>(null);
  const [udaEditando, setUdaEditando] = useState<Uda | null>(null);
  const [form, setForm] = useState<FormState>(VACIO);
  // Motivo del cambio (obligatorio si cambia la clasificación de la muerte)
  const [motivoCambio, setMotivoCambio] = useState("");
  const [errorMotivo, setErrorMotivo] = useState<string | null>(null);
  const [dialogoMotivoAbierto, setDialogoMotivoAbierto] = useState(false);
  const [udaEliminando, setUdaEliminando] = useState<Uda | null>(null);

  const abrirCrear = (caso: CasoBrote) => {
    setCasoActivo(caso);
    setUdaEditando(null);
    setForm(VACIO);
    setMotivoCambio("");
    setDialogoAbierto(true);
  };

  const abrirEditar = (caso: CasoBrote, uda: Uda) => {
    setCasoActivo(caso);
    setUdaEditando(uda);
    setForm(desdeUda(uda));
    setMotivoCambio("");
    setDialogoAbierto(true);
  };

  const guardar = useMutation({
    mutationFn: async (motivo?: string) => {
      const body = {
        clasificacion: form.clasificacion,
        cuadroClinico: form.cuadroClinico || null,
        fechaProbableExposicion: form.fechaProbableExposicion || null,
        aislamientos: form.aislamientos || null,
        antibiograma: form.antibiograma || null,
        antibioticosDetalle: form.antibioticosDetalle || null,
        antibioticoInicio: form.antibioticoInicio || null,
        antibioticoFin: form.antibioticoFin || null,
        envioAislamientoIns: form.envioAislamientoIns,
        causasDefuncion: form.causasDefuncion || null,
        analisis: form.analisis || null,
        fechaEnvio: form.fechaEnvio || null,
      };
      if (udaEditando) {
        const r = await fetchAudit(`/api/udas/${udaEditando.id}`, "PUT", {
          responsable,
          motivo: motivo ?? (motivoCambio.trim() || undefined),
          body,
        });
        return leerConfirmacion(r);
      }
      // La creación registra la clasificación de la muerte (sensible): motivo obligatorio
      const r = await fetchAudit("/api/udas", "POST", {
        responsable,
        motivo: motivo ?? (motivoCambio.trim() || undefined),
        body: { casoId: casoActivo?.id, ...body },
      });
      return leerConfirmacion(r);
    },
    onSuccess: () => {
      toast.success(udaEditando ? "Unidad de análisis actualizada" : "Unidad de análisis creada");
      qc.invalidateQueries({ queryKey: clave });
      qc.invalidateQueries({ queryKey: ["brotes"] });
      qc.invalidateQueries({ queryKey: ["alertas"] });
      setDialogoMotivoAbierto(false);
      setDialogoAbierto(false);
    },
    onError: (e: Error) => {
      const mensaje = e.message;
      // El registro y el cambio de clasificación de la muerte exigen motivo: reintento pidiéndolo
      if (/motivo|clasificaci/i.test(mensaje)) {
        setErrorMotivo(mensaje);
        setDialogoMotivoAbierto(true);
      } else {
        setDialogoMotivoAbierto(false);
        toast.error(mensaje);
      }
    },
  });

  const eliminar = useMutation({
    mutationFn: async ({ uda, motivo }: { uda: Uda; motivo: string }) => {
      return bajaConAviso(`/api/udas/${uda.id}`, responsable, motivo);
    },
    onSuccess: (data) => {
      toast.success("Unidad de análisis eliminada", { description: data?.aviso });
      qc.invalidateQueries({ queryKey: clave });
      qc.invalidateQueries({ queryKey: ["brotes"] });
      setUdaEliminando(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const set = actualizarCampo(setForm);

  if (fallecidos.length === 0) {
    return (
      <EmptyState
        icono={<FileWarning className="h-8 w-8" />}
        titulo="No hay casos fallecidos en este brote"
        descripcion="Cuando un caso del brote fallezca, debe realizarse la unidad de análisis para clasificar la muerte como atribuible, no atribuible o no asociada (Anexo 4 del protocolo)."
      />
    );
  }

  const renderListaUnidades = () => (
    <div className="space-y-3">
      {fallecidos.map((caso) => {
        const uda = caso.uda ?? null;
        const metaClasif = CLASIFICACIONES_UDA.find((c) => c.value === uda?.clasificacion);
        const restantes = diasRestantesPlazo(caso.fechaDefuncion);
        return (
          <Card key={caso.id} className="border shadow-sm">
            <CardContent className="p-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-sm">
                    {caso.nombres} {caso.apellidos ?? ""}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {caso.numeroDocumento ? `Doc. ${caso.numeroDocumento} · ` : ""}Falleció el{" "}
                    {fmtFecha(caso.fechaDefuncion)}
                  </p>
                  {uda ? (
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <Badge variant="outline" className={metaClasif?.tono ?? ""}>
                        {metaClasif?.label ?? uda.clasificacion}
                      </Badge>
                      {uda.fechaEnvio ? (
                        <Badge
                          variant="outline"
                          className="bg-emerald-50 text-emerald-700 border-emerald-300"
                        >
                          Enviada al INS · {fmtFecha(uda.fechaEnvio)}
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className={
                            restantes !== null && restantes < 0
                              ? "bg-rose-100 text-rose-800 border-rose-300"
                              : "bg-amber-50 text-amber-700 border-amber-300"
                          }
                        >
                          {restantes !== null && restantes < 0
                            ? `Plazo vencido (${Math.abs(restantes)} días)`
                            : `Pendiente de envío · ${restantes ?? "?"} días restantes`}
                        </Badge>
                      )}
                    </div>
                  ) : (
                    <div className="mt-2">
                      <Badge
                        variant="outline"
                        className="bg-amber-50 text-amber-700 border-amber-300"
                      >
                        Sin unidad de análisis registrada
                      </Badge>
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!uda && (
                    <Button
                      className="bg-teal-600 hover:bg-teal-700"
                      size="sm"
                      onClick={() => abrirCrear(caso)}
                    >
                      <Plus className="mr-2 h-4 w-4" /> Crear unidad de análisis
                    </Button>
                  )}
                  {uda && (
                    <>
                      <Button variant="outline" size="sm" onClick={() => abrirEditar(caso, uda)}>
                        <Pencil className="mr-2 h-4 w-4" /> Editar UDA
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => window.open(`/api/export/uda/${uda.id}`)}
                      >
                        <Download className="mr-2 h-4 w-4" /> Word
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 text-rose-700 hover:text-rose-800 hover:bg-rose-50"
                        onClick={() => setUdaEliminando(uda)}
                        aria-label="Eliminar unidad de análisis"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-teal-200 bg-teal-50/60 p-4 text-sm text-teal-900">
        <p className="font-semibold">Clasificación de muertes en brotes de IAAS</p>
        <p className="text-xs mt-1 leading-relaxed">
          Plazo: {DIAS_PLAZO_UDA} días desde la defunción. Se remite con el SITREP de cierre.
        </p>
      </div>

      {renderListaUnidades()}

      {/* Diálogo de UDA */}
      <Dialog open={dialogoAbierto} onOpenChange={setDialogoAbierto}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {udaEditando ? "Editar unidad de análisis" : "Nueva unidad de análisis"}
            </DialogTitle>
            <DialogDescription>
              {casoActivo
                ? `${casoActivo.nombres} ${casoActivo.apellidos ?? ""} — Anexo 4 del protocolo INS.`
                : ""}{" "}
              Plazo de {DIAS_PLAZO_UDA} días desde la defunción; se remite con el SITREP de cierre.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                Clasificación de la muerte
              </Label>
              <RadioGroup
                value={form.clasificacion}
                onValueChange={(v) => set("clasificacion", v)}
                aria-label="Clasificación de la muerte"
                className="space-y-2"
              >
                {CLASIFICACIONES_UDA.map((c) => (
                  <label
                    key={c.value}
                    className="flex items-start gap-3 rounded-lg border p-3 cursor-pointer has-[[data-state=checked]]:border-teal-400 has-[[data-state=checked]]:bg-teal-50/50"
                  >
                    <RadioGroupItem value={c.value} className="mt-0.5" />
                    <div>
                      <p className="text-sm font-medium">{c.label}</p>
                      <p className="text-xs text-muted-foreground mt-0.5 leading-snug">{c.desc}</p>
                    </div>
                  </label>
                ))}
              </RadioGroup>
            </div>

            <Campo label="a) Cuadro clínico">
              <Textarea
                rows={3}
                value={form.cuadroClinico}
                onChange={(e) => set("cuadroClinico", e.target.value)}
                placeholder="Descripción del cuadro clínico previo a la muerte"
              />
            </Campo>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo label="b) Fecha probable de exposición">
                <Input
                  type="date"
                  value={form.fechaProbableExposicion}
                  onChange={(e) => set("fechaProbableExposicion", e.target.value)}
                />
              </Campo>
              <Campo label="f) Envío de aislamiento al INS (LNR)">
                <label className="flex items-center gap-3 rounded-lg border px-3 h-9 cursor-pointer">
                  <Switch
                    checked={form.envioAislamientoIns}
                    onCheckedChange={(v) => set("envioAislamientoIns", v)}
                    aria-label="Aislamiento enviado al INS"
                  />
                  <span className="text-sm">
                    {form.envioAislamientoIns ? "Enviado" : "No enviado"}
                  </span>
                </label>
              </Campo>
            </div>
            <Campo label="c) Resumen de aislamientos microbiológicos">
              <Textarea
                rows={3}
                value={form.aislamientos}
                onChange={(e) => set("aislamientos", e.target.value)}
                placeholder="Muestras, fechas y resultados de los aislamientos"
              />
            </Campo>
            <Campo label="d) Antibiograma / fungigrama">
              <Textarea
                rows={3}
                value={form.antibiograma}
                onChange={(e) => set("antibiograma", e.target.value)}
                placeholder="Perfil de sensibilidad y resistencia"
              />
            </Campo>
            <div className="grid gap-4 sm:grid-cols-3">
              <Campo label="e) Antibióticos (detalle)" className="sm:col-span-3">
                <Textarea
                  rows={2}
                  value={form.antibioticosDetalle}
                  onChange={(e) => set("antibioticosDetalle", e.target.value)}
                  placeholder="Esquemas antibióticos relacionados con la infección"
                />
              </Campo>
              <Campo label="Inicio de antibióticos">
                <Input
                  type="date"
                  value={form.antibioticoInicio}
                  onChange={(e) => set("antibioticoInicio", e.target.value)}
                />
              </Campo>
              <Campo label="Fin de antibióticos">
                <Input
                  type="date"
                  value={form.antibioticoFin}
                  onChange={(e) => set("antibioticoFin", e.target.value)}
                />
              </Campo>
            </div>
            <Campo label="g) Cadena de causas de defunción (certificado)">
              <Textarea
                rows={2}
                value={form.causasDefuncion}
                onChange={(e) => set("causasDefuncion", e.target.value)}
                placeholder="a) Causa básica; b) …; c) …"
              />
            </Campo>
            <Campo label="Análisis y conclusiones">
              <Textarea
                rows={3}
                value={form.analisis}
                onChange={(e) => set("analisis", e.target.value)}
                placeholder="Conclusión del análisis del caso fallecido"
              />
            </Campo>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo label="Fecha de envío al INS">
                <Input
                  type="date"
                  value={form.fechaEnvio}
                  onChange={(e) => set("fechaEnvio", e.target.value)}
                />
              </Campo>
            </div>

            {/* Trazabilidad del cambio (creación y edición: la clasificación es sensible) */}
            <div className="space-y-1.5 rounded-lg border border-zinc-200 bg-zinc-50/50 p-3">
              <Label htmlFor="uda-motivo" className="text-xs font-medium text-muted-foreground">
                Motivo (obligatorio si registra o cambia la clasificación de la muerte)
              </Label>
              <Textarea
                id="uda-motivo"
                rows={3}
                value={motivoCambio}
                onChange={(e) => setMotivoCambio(e.target.value)}
                placeholder="Razón del registro o la edición: análisis inicial del comité, nueva información del laboratorio, corrección de la cadena de causas…"
                maxLength={500}
              />
            </div>
          </div>

          <DialogFooter className="border-t pt-4">
            <Button
              variant="outline"
              onClick={() => setDialogoAbierto(false)}
              disabled={guardar.isPending}
            >
              Cancelar
            </Button>
            <Button
              className="bg-teal-600 hover:bg-teal-700"
              onClick={() => {
                if (motivoCambio.trim().length >= 5) {
                  guardar.mutate(motivoCambio.trim());
                } else {
                  // La clasificación de la muerte es sensible: motivo antes de enviar
                  setErrorMotivo(null);
                  setDialogoMotivoAbierto(true);
                }
              }}
              disabled={guardar.isPending}
            >
              {guardar.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {udaEditando ? "Guardar cambios" : "Crear unidad de análisis"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmación de eliminación con motivo (baja trazable) */}
      <DialogoMotivo
        open={udaEliminando !== null}
        onOpenChange={(v) => !v && setUdaEliminando(null)}
        titulo="Eliminar unidad de análisis"
        descripcion={
          "El caso fallecido quedará sin UDA registrada y deberá crearse de nuevo. Los reportes UDA emitidos y archivados se conservan."
        }
        textoBoton="Eliminar UDA"
        tonoBoton="destructive"
        cargando={eliminar.isPending}
        onConfirmar={(motivo) => {
          if (udaEliminando) eliminar.mutate({ uda: udaEliminando, motivo });
        }}
      />

      {/* Confirmación con motivo (la clasificación de la muerte es sensible) */}
      <DialogoMotivo
        open={dialogoMotivoAbierto}
        onOpenChange={(o) => {
          setDialogoMotivoAbierto(o);
          if (!o) setErrorMotivo(null);
        }}
        titulo={
          udaEditando
            ? "Motivo de la edición de la unidad de análisis"
            : "Motivo del registro de la unidad de análisis"
        }
        descripcion={
          (errorMotivo ? `${errorMotivo} ` : "") +
          "La clasificación de la muerte (atribuible / no atribuible / no asociada) es información sensible y exige un motivo explícito."
        }
        textoBoton="Guardar con motivo"
        cargando={guardar.isPending}
        onConfirmar={(motivo) => guardar.mutate(motivo)}
      />
    </div>
  );
}
