"use client";

// Diálogo de creación / edición de brote (secciones: identificación, agente y
// servicio, población e investigación). Al crear, el código BR-YYYY-NNN lo
// genera la API automáticamente.
import { cloneElement, isValidElement, useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { DialogoMotivo } from "@/components/iaas/dialogo-motivo";
import { fetchAudit, leerError, useResponsableStore } from "@/lib/iaas/cliente-audit";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CRITERIOS_CONFIRMACION,
  ESTADOS_BROTE,
  GRUPOS_POBLACIONALES,
  MICROORGANISMOS,
  PERFILES_RESISTENCIA,
  SERVICIOS,
  TIPOS_BROTE,
  TIPOS_MICROORGANISMO,
  TIPOS_MUESTRA,
} from "@/lib/iaas/constants";
import { apiGet, fechaInput, SIN_VALOR, type BroteDetalle, type IpsLista } from "./tipos";

interface BroteFormProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  brote?: BroteDetalle | null;
  onGuardado?: (id: string) => void;
}

interface FormState {
  ipsId: string;
  estado: string;
  fechaIdentificacion: string;
  fechaNotificacion: string;
  fechaInicio: string;
  fechaUltimoCaso: string;
  fechaCierre: string;
  criterioConfirmacion: string;
  esPseudobrote: boolean;
  microorganismo: string;
  microorganismoOtro: string;
  tipoMicroorganismo: string;
  perfilResistencia: string;
  tipoMuestra: string;
  servicioPrincipal: string;
  serviciosAfectados: string[];
  tipoBrote: string;
  grupoPoblacional: string;
  numeroExpuestos: string;
  definicionCaso: string;
  hipotesis: string;
  hipotesisEstado: string;
  notas: string;
}

function estadoInicial(brote?: BroteDetalle | null): FormState {
  const microConocido = brote?.microorganismo ? MICROORGANISMOS.includes(brote.microorganismo) : false;
  return {
    ipsId: brote?.ipsId ?? "",
    estado: brote?.estado ?? "SOSPECHA",
    fechaIdentificacion: fechaInput(brote?.fechaIdentificacion),
    fechaNotificacion: fechaInput(brote?.fechaNotificacion),
    fechaInicio: fechaInput(brote?.fechaInicio),
    fechaUltimoCaso: fechaInput(brote?.fechaUltimoCaso),
    fechaCierre: fechaInput(brote?.fechaCierre),
    criterioConfirmacion: brote?.criterioConfirmacion ?? SIN_VALOR,
    esPseudobrote: brote?.esPseudobrote ?? false,
    microorganismo: brote?.microorganismo ? (microConocido ? brote.microorganismo : "Otro") : SIN_VALOR,
    microorganismoOtro: brote?.microorganismo && !microConocido ? brote.microorganismo : "",
    tipoMicroorganismo: brote?.tipoMicroorganismo ?? SIN_VALOR,
    perfilResistencia: brote?.perfilResistencia ?? SIN_VALOR,
    tipoMuestra: brote?.tipoMuestra ?? SIN_VALOR,
    servicioPrincipal: brote?.servicioPrincipal ?? SIN_VALOR,
    serviciosAfectados: brote?.serviciosAfectadosArr ?? [],
    tipoBrote: brote?.tipoBrote ?? SIN_VALOR,
    grupoPoblacional: brote?.grupoPoblacional ?? SIN_VALOR,
    numeroExpuestos: brote?.numeroExpuestos != null ? String(brote.numeroExpuestos) : "",
    definicionCaso: brote?.definicionCaso ?? "",
    hipotesis: brote?.hipotesis ?? "",
    hipotesisEstado: brote?.hipotesisEstado ?? SIN_VALOR,
    notas: brote?.notas ?? "",
  };
}

const ESTADOS_HIPOTESIS = [
  { value: "FORMULADA", label: "Formulada" },
  { value: "EN_EVALUACION", label: "En evaluación" },
  { value: "CONFIRMADA", label: "Confirmada" },
  { value: "REFORMULADA", label: "Reformulada" },
];

function Campo({
  label,
  requerido,
  children,
  className,
}: {
  label: string;
  requerido?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const id = useId();
  const esSelect = isValidElement(children) && children.type === Select;
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
      <Label htmlFor={esSelect ? undefined : id} className="text-xs font-medium text-muted-foreground">
        {label}
        {requerido && <span className="text-rose-600 ml-0.5">*</span>}
      </Label>
      {isValidElement(children)
        ? cloneElement(children as React.ReactElement<{ id?: string }>, { id })
        : children}
    </div>
  );
}

export default function BroteForm({ open, onOpenChange, brote, onGuardado }: BroteFormProps) {
  const esEdicion = Boolean(brote);
  const qc = useQueryClient();
  const { responsable } = useResponsableStore();
  const [form, setForm] = useState<FormState>(() => estadoInicial(brote));
  // Motivo opcional del cambio (obligatorio si el guardado toca campos sensibles)
  const [motivoCambio, setMotivoCambio] = useState("");
  // Reintento pidiendo motivo cuando la API responde 400 por cambio sensible
  const [errorMotivo, setErrorMotivo] = useState<string | null>(null);
  const [dialogoMotivoAbierto, setDialogoMotivoAbierto] = useState(false);

  const { data: ipsList, isLoading: cargandoIps } = useQuery<IpsLista[]>({
    queryKey: ["ips-activas"],
    queryFn: () => apiGet<IpsLista[]>("/api/ips?soloActivas=true"),
    enabled: open,
  });

  const set = <K extends keyof FormState>(campo: K, valor: FormState[K]) =>
    setForm((f) => ({ ...f, [campo]: valor }));

  const toggleServicio = (servicio: string, activo: boolean) => {
    setForm((f) => ({
      ...f,
      serviciosAfectados: activo
        ? [...f.serviciosAfectados, servicio]
        : f.serviciosAfectados.filter((s) => s !== servicio),
    }));
  };

  const guardar = useMutation({
    mutationFn: async (motivo?: string) => {
      const body = {
        ipsId: form.ipsId || null,
        estado: form.estado,
        fechaIdentificacion: form.fechaIdentificacion || null,
        fechaNotificacion: form.fechaNotificacion || null,
        fechaInicio: form.fechaInicio || null,
        fechaUltimoCaso: form.fechaUltimoCaso || null,
        fechaCierre: form.fechaCierre || null,
        criterioConfirmacion: form.criterioConfirmacion === SIN_VALOR ? null : form.criterioConfirmacion,
        esPseudobrote: form.esPseudobrote,
        microorganismo:
          form.microorganismo === SIN_VALOR ? null : form.microorganismo === "Otro" ? form.microorganismoOtro || null : form.microorganismo,
        tipoMicroorganismo: form.tipoMicroorganismo === SIN_VALOR ? null : form.tipoMicroorganismo,
        perfilResistencia: form.perfilResistencia === SIN_VALOR ? null : form.perfilResistencia,
        tipoMuestra: form.tipoMuestra === SIN_VALOR ? null : form.tipoMuestra,
        servicioPrincipal: form.servicioPrincipal === SIN_VALOR ? null : form.servicioPrincipal,
        serviciosAfectados: form.serviciosAfectados,
        tipoBrote: form.tipoBrote === SIN_VALOR ? null : form.tipoBrote,
        grupoPoblacional: form.grupoPoblacional === SIN_VALOR ? null : form.grupoPoblacional,
        numeroExpuestos: form.numeroExpuestos === "" ? null : Number(form.numeroExpuestos),
        definicionCaso: form.definicionCaso || null,
        hipotesis: form.hipotesis || null,
        hipotesisEstado: form.hipotesisEstado === SIN_VALOR ? null : form.hipotesisEstado,
        notas: form.notas || null,
      };
      if (esEdicion && brote) {
        const r = await fetchAudit(`/api/brotes/${brote.id}`, "PUT", {
          responsable,
          motivo: motivo ?? (motivoCambio.trim() || undefined),
          body,
        });
        if (!r.ok) throw new Error(await leerError(r));
        return (await r.json()) as { id: string };
      }
      // La creación registra el estado del brote (campo sensible): motivo obligatorio
      const r = await fetchAudit("/api/brotes", "POST", {
        responsable,
        motivo: motivo ?? (motivoCambio.trim() || undefined),
        body,
      });
      if (!r.ok) throw new Error(await leerError(r));
      return (await r.json()) as { id: string };
    },
    onSuccess: (resultado) => {
      toast.success(esEdicion ? "Brote actualizado" : "Brote creado", {
        description: esEdicion ? brote?.codigo : "Se generó el código y el checklist de 14 componentes.",
      });
      qc.invalidateQueries({ queryKey: ["brotes"] });
      if (esEdicion && brote) qc.invalidateQueries({ queryKey: ["brote", brote.id] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["alertas"] });
      setDialogoMotivoAbierto(false);
      onOpenChange(false);
      onGuardado?.(resultado.id);
    },
    onError: (e: Error) => {
      const mensaje = e.message;
      // La API rechaza operaciones sobre campos sensibles sin motivo: se reintenta pidiéndolo
      if (/motivo/i.test(mensaje)) {
        setErrorMotivo(mensaje);
        setDialogoMotivoAbierto(true);
      } else {
        setDialogoMotivoAbierto(false);
        toast.error(mensaje);
      }
    },
  });

  const enviar = () => {
    if (!form.ipsId) {
      toast.error("Debe seleccionar la IPS donde se presentó el brote");
      return;
    }
    if (form.microorganismo === "Otro" && !form.microorganismoOtro.trim()) {
      toast.error("Escriba el nombre del microorganismo");
      return;
    }
    if (motivoCambio.trim().length >= 5) {
      guardar.mutate(motivoCambio.trim());
      return;
    }
    // La creación y la edición tocan campos sensibles (estado del brote):
    // la API exige motivo explícito, por lo que se pide ANTES de enviar.
    setErrorMotivo(null);
    setDialogoMotivoAbierto(true);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{esEdicion ? `Editar brote ${brote?.codigo}` : "Nuevo brote de IAAS"}</DialogTitle>
          <DialogDescription>
            {esEdicion
              ? "Actualice los datos de identificación, agente y servicio del brote."
              : "El código se genera automáticamente (BR-AÑO-CONSECUTIVO) y se crea el checklist de los 14 componentes de investigación."}
          </DialogDescription>
        </DialogHeader>

        {/* 1. Identificación */}
        <fieldset className="space-y-4">
          <legend className="text-sm font-semibold text-teal-800 mb-1">1. Identificación</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo label="IPS" requerido className="sm:col-span-2">
              {cargandoIps ? (
                <Skeleton className="h-9 w-full" />
              ) : (
                <Select value={form.ipsId || SIN_VALOR} onValueChange={(v) => set("ipsId", v === SIN_VALOR ? "" : v)}>
                  <SelectTrigger aria-label="IPS" className="w-full">
                    <SelectValue placeholder="Seleccione la IPS" />
                  </SelectTrigger>
                  <SelectContent>
                    {(ipsList ?? []).map((i) => (
                      <SelectItem key={i.id} value={i.id}>
                        {i.nombre} — {i.municipio}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </Campo>
            <Campo label="Estado del brote">
              <Select value={form.estado} onValueChange={(v) => set("estado", v)}>
                <SelectTrigger aria-label="Estado del brote" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ESTADOS_BROTE.map((e) => (
                    <SelectItem key={e.value} value={e.value}>
                      {e.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
            <Campo label="Criterio de confirmación">
              <Select value={form.criterioConfirmacion} onValueChange={(v) => set("criterioConfirmacion", v)}>
                <SelectTrigger aria-label="Criterio de confirmación" className="w-full">
                  <SelectValue placeholder="Sin definir" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SIN_VALOR}>— Sin definir —</SelectItem>
                  {CRITERIOS_CONFIRMACION.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
            <Campo label="Fecha de identificación">
              <Input type="date" value={form.fechaIdentificacion} onChange={(e) => set("fechaIdentificacion", e.target.value)} />
            </Campo>
            <Campo label="Fecha de notificación">
              <Input type="date" value={form.fechaNotificacion} onChange={(e) => set("fechaNotificacion", e.target.value)} />
            </Campo>
            <Campo label="Fecha de inicio (caso índice)">
              <Input type="date" value={form.fechaInicio} onChange={(e) => set("fechaInicio", e.target.value)} />
            </Campo>
            <Campo label="Fecha del último caso">
              <Input type="date" value={form.fechaUltimoCaso} onChange={(e) => set("fechaUltimoCaso", e.target.value)} />
            </Campo>
            <Campo label="Fecha de cierre">
              <Input type="date" value={form.fechaCierre} onChange={(e) => set("fechaCierre", e.target.value)} />
            </Campo>
            <div className="flex items-center justify-between rounded-lg border p-3 sm:col-span-2">
              <div>
                <Label htmlFor="pseudobrote" className="text-sm font-medium">
                  Clasificar como pseudobrote
                </Label>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Cuando se demuestra que no hay un brote real (p. ej., contaminación de muestras).
                </p>
              </div>
              <Switch id="pseudobrote" checked={form.esPseudobrote} onCheckedChange={(v) => set("esPseudobrote", v)} />
            </div>
          </div>
        </fieldset>

        {/* 2. Agente y servicio */}
        <fieldset className="space-y-4 border-t pt-4">
          <legend className="text-sm font-semibold text-teal-800 mb-1">2. Agente y servicio</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo label="Microorganismo">
              <Select value={form.microorganismo} onValueChange={(v) => set("microorganismo", v)}>
                <SelectTrigger aria-label="Microorganismo" className="w-full">
                  <SelectValue placeholder="Sin definir" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SIN_VALOR}>— Sin definir —</SelectItem>
                  {MICROORGANISMOS.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
            {form.microorganismo === "Otro" && (
              <Campo label="Nombre del microorganismo" requerido>
                <Input
                  value={form.microorganismoOtro}
                  onChange={(e) => set("microorganismoOtro", e.target.value)}
                  placeholder="Escriba el microorganismo aislado"
                />
              </Campo>
            )}
            <Campo label="Tipo de microorganismo">
              <Select value={form.tipoMicroorganismo} onValueChange={(v) => set("tipoMicroorganismo", v)}>
                <SelectTrigger aria-label="Tipo de microorganismo" className="w-full">
                  <SelectValue placeholder="Sin definir" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SIN_VALOR}>— Sin definir —</SelectItem>
                  {TIPOS_MICROORGANISMO.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
            <Campo label="Perfil de resistencia">
              <Select value={form.perfilResistencia} onValueChange={(v) => set("perfilResistencia", v)}>
                <SelectTrigger aria-label="Perfil de resistencia" className="w-full">
                  <SelectValue placeholder="Sin definir" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SIN_VALOR}>— Sin definir —</SelectItem>
                  {PERFILES_RESISTENCIA.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
            <Campo label="Tipo de muestra">
              <Select value={form.tipoMuestra} onValueChange={(v) => set("tipoMuestra", v)}>
                <SelectTrigger aria-label="Tipo de muestra" className="w-full">
                  <SelectValue placeholder="Sin definir" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SIN_VALOR}>— Sin definir —</SelectItem>
                  {TIPOS_MUESTRA.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
            <Campo label="Servicio principal">
              <Select value={form.servicioPrincipal} onValueChange={(v) => set("servicioPrincipal", v)}>
                <SelectTrigger aria-label="Servicio principal" className="w-full">
                  <SelectValue placeholder="Sin definir" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SIN_VALOR}>— Sin definir —</SelectItem>
                  {SERVICIOS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
            <Campo label="Tipo de brote">
              <Select value={form.tipoBrote} onValueChange={(v) => set("tipoBrote", v)}>
                <SelectTrigger aria-label="Tipo de brote" className="w-full">
                  <SelectValue placeholder="Sin definir" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SIN_VALOR}>— Sin definir —</SelectItem>
                  {TIPOS_BROTE.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
            <Campo label="Grupo poblacional">
              <Select value={form.grupoPoblacional} onValueChange={(v) => set("grupoPoblacional", v)}>
                <SelectTrigger aria-label="Grupo poblacional" className="w-full">
                  <SelectValue placeholder="Sin definir" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SIN_VALOR}>— Sin definir —</SelectItem>
                  {GRUPOS_POBLACIONALES.map((g) => (
                    <SelectItem key={g.value} value={g.value}>
                      {g.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
            <div className="sm:col-span-2 space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">Servicios afectados</Label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 rounded-lg border p-3">
                {SERVICIOS.map((s) => (
                  <label key={s} className="flex items-center gap-2 text-sm font-normal cursor-pointer min-h-[32px]">
                    <Checkbox
                      checked={form.serviciosAfectados.includes(s)}
                      onCheckedChange={(v) => toggleServicio(s, v === true)}
                      aria-label={s}
                    />
                    <span className="text-sm leading-tight">{s}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </fieldset>

        {/* 3. Población e investigación */}
        <fieldset className="space-y-4 border-t pt-4">
          <legend className="text-sm font-semibold text-teal-800 mb-1">3. Población e investigación</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo label="Número de expuestos">
              <Input
                type="number"
                min={0}
                value={form.numeroExpuestos}
                onChange={(e) => set("numeroExpuestos", e.target.value)}
                placeholder="Pacientes expuestos en el servicio"
              />
            </Campo>
            <Campo label="Estado de la hipótesis">
              <Select value={form.hipotesisEstado} onValueChange={(v) => set("hipotesisEstado", v)}>
                <SelectTrigger aria-label="Estado de la hipótesis" className="w-full">
                  <SelectValue placeholder="Sin definir" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SIN_VALOR}>— Sin definir —</SelectItem>
                  {ESTADOS_HIPOTESIS.map((h) => (
                    <SelectItem key={h.value} value={h.value}>
                      {h.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
            <Campo label="Definición de caso" className="sm:col-span-2">
              <Textarea
                rows={3}
                value={form.definicionCaso}
                onChange={(e) => set("definicionCaso", e.target.value)}
                placeholder="Criterios clínicos, epidemiológicos y microbiológicos en tiempo, lugar y persona"
              />
            </Campo>
            <Campo label="Hipótesis de contagio" className="sm:col-span-2">
              <Textarea
                rows={3}
                value={form.hipotesis}
                onChange={(e) => set("hipotesis", e.target.value)}
                placeholder="Naturaleza, magnitud y severidad: reservorios, vías de transmisión, factores de riesgo"
              />
            </Campo>
            <Campo label="Notas" className="sm:col-span-2">
              <Textarea rows={2} value={form.notas} onChange={(e) => set("notas", e.target.value)} />
            </Campo>
          </div>
        </fieldset>

        {/* 4. Trazabilidad del cambio (creación y edición: la API exige motivo) */}
        <fieldset className="space-y-4 border-t pt-4">
          <legend className="text-sm font-semibold text-teal-800 mb-1">4. Trazabilidad del cambio</legend>
          <Campo label="Motivo del cambio (obligatorio)" className="sm:col-span-2">
            <Textarea
              rows={3}
              value={motivoCambio}
              onChange={(e) => setMotivoCambio(e.target.value)}
              placeholder="Razón del registro o la edición: apertura de la investigación, actualización de fechas de notificación, corrección del número de expuestos, cambio de criterio de confirmación…"
              maxLength={500}
            />
          </Campo>
          <p className="text-xs text-muted-foreground sm:col-span-2 -mt-2">
            El estado del brote, las fechas de identificación/notificación, el número de expuestos y el criterio de confirmación
            son información sensible: el motivo se conserva con el responsable y los valores anteriores y posteriores.
          </p>
        </fieldset>

        <DialogFooter className="border-t pt-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground mr-auto">
            <span className="sr-only">Responsable registrado: </span>
            <Badge variant="outline" className="font-normal">
              {responsable.trim() === "" ? "(responsable no registrado)" : responsable}
            </Badge>
          </div>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={guardar.isPending}>
            Cancelar
          </Button>
          <Button className="bg-teal-600 hover:bg-teal-700" onClick={enviar} disabled={guardar.isPending}>
            {guardar.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {esEdicion ? "Guardar cambios" : "Crear brote"}
          </Button>
        </DialogFooter>
      </DialogContent>

      {/* Confirmación con motivo (creación y edición tocan campos sensibles) */}
      <DialogoMotivo
        open={dialogoMotivoAbierto}
        onOpenChange={(o) => {
          setDialogoMotivoAbierto(o);
          if (!o) setErrorMotivo(null);
        }}
        titulo={esEdicion ? "Motivo de la edición del brote" : "Motivo del registro del brote"}
        descripcion={
          (errorMotivo ? `${errorMotivo} ` : "") +
          (esEdicion
            ? "Es obligatorio para cambios sensibles: estado, fechas de notificación, expuestos o criterio de confirmación."
            : "El estado del brote se registra como información sensible desde la apertura de la investigación.")
        }
        textoBoton="Guardar con motivo"
        cargando={guardar.isPending}
        onConfirmar={(motivo) => guardar.mutate(motivo)}
      />
    </Dialog>
  );
}
