"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Save } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { DialogoMotivo } from "@/components/iaas/dialogo-motivo";
import { fetchAudit, leerError, useResponsableStore } from "@/lib/iaas/cliente-audit";
import {
  DIAGNOSTICOS_IAAS,
  DISPOSITIVOS,
  GRUPOS_POBLACIONALES_CASO,
  MICROORGANISMOS,
  PERFILES_RESISTENCIA,
  SERVICIOS,
  TIPOS_DOCUMENTO,
  TIPOS_MUESTRA,
} from "@/lib/iaas/constants";
import { parseJsonArr } from "@/components/iaas/shared";
import { toInputFecha, type BroteRef, type CasoListItem, type IpsItem } from "./tipos";

/** Valor centinela para las opciones "sin valor" de los Select (Radix no permite item con value="") */
const VACIO = "__sin_valor__";

interface FormState {
  nombres: string;
  apellidos: string;
  tipoDocumento: string;
  numeroDocumento: string;
  fechaNacimiento: string;
  edad: string;
  unidadEdad: string;
  sexo: string;
  grupoPoblacional: string;
  municipioResidencia: string;
  ipsId: string;
  servicioDiagnostico: string;
  servicio48h: string;
  fechaIngresoIps: string;
  fechaIngresoServicio: string;
  sivigilaId: string;
  semanaEpidemiologica: string;
  fuente: string;
  diagnosticoBase: string;
  comorbilidades: string;
  fechaInicioSintomas: string;
  fechaTomaMuestra: string;
  tipoMuestra: string;
  microorganismo: string;
  otroMicro: string;
  perfilResistencia: string;
  diagnosticoIaas: string;
  tipoClasificacion: string;
  clasificacionIaas: string;
  esCasoIndice: boolean;
  esCasoPrimario: boolean;
  dispositivos: string[];
  medicamentosComunes: string;
  antibioticos: string;
  estadoPaciente: string;
  fechaDefuncion: string;
  notas: string;
  broteId: string;
}

function estadoInicial(caso: CasoListItem | null): FormState {
  const micro = caso?.microorganismo ?? "";
  const esOtro = micro !== "" && !MICROORGANISMOS.includes(micro);
  return {
    nombres: caso?.nombres ?? "",
    apellidos: caso?.apellidos ?? "",
    tipoDocumento: caso?.tipoDocumento ?? "",
    numeroDocumento: caso?.numeroDocumento ?? "",
    fechaNacimiento: toInputFecha(caso?.fechaNacimiento),
    edad: caso?.edad !== null && caso?.edad !== undefined ? String(caso.edad) : "",
    unidadEdad: caso?.unidadEdad ?? "",
    sexo: caso?.sexo ?? "",
    grupoPoblacional: caso?.grupoPoblacional ?? "",
    municipioResidencia: caso?.municipioResidencia ?? "",
    ipsId: caso?.ipsId ?? "",
    servicioDiagnostico: caso?.servicioDiagnostico ?? "",
    servicio48h: caso?.servicio48h ?? "",
    fechaIngresoIps: toInputFecha(caso?.fechaIngresoIps),
    fechaIngresoServicio: toInputFecha(caso?.fechaIngresoServicio),
    sivigilaId: caso?.sivigilaId ?? "",
    semanaEpidemiologica:
      caso?.semanaEpidemiologica !== null && caso?.semanaEpidemiologica !== undefined
        ? String(caso.semanaEpidemiologica)
        : "",
    fuente: caso?.fuente ?? "MANUAL",
    diagnosticoBase: caso?.diagnosticoBase ?? "",
    comorbilidades: caso?.comorbilidades ?? "",
    fechaInicioSintomas: toInputFecha(caso?.fechaInicioSintomas),
    fechaTomaMuestra: toInputFecha(caso?.fechaTomaMuestra),
    tipoMuestra: caso?.tipoMuestra ?? "",
    microorganismo: esOtro ? "Otro" : micro,
    otroMicro: esOtro ? micro : "",
    perfilResistencia: caso?.perfilResistencia ?? "",
    diagnosticoIaas: caso?.diagnosticoIaas ?? "",
    tipoClasificacion: caso?.tipoClasificacion ?? "INFECCION",
    clasificacionIaas: caso?.clasificacionIaas ?? "",
    esCasoIndice: caso?.esCasoIndice ?? false,
    esCasoPrimario: caso?.esCasoPrimario ?? false,
    dispositivos: parseJsonArr(caso?.dispositivos),
    medicamentosComunes: caso?.medicamentosComunes ?? "",
    antibioticos: caso?.antibioticos ?? "",
    estadoPaciente: caso?.estadoPaciente ?? "HOSPITALIZADO",
    fechaDefuncion: toInputFecha(caso?.fechaDefuncion),
    notas: caso?.notas ?? "",
    broteId: caso?.broteId ?? "",
  };
}

interface CasoFormProps {
  abierto: boolean;
  onCerrar: () => void;
  /** Caso a editar; null para creación */
  caso?: CasoListItem | null;
  brotes: BroteRef[];
  ipsOpciones: IpsItem[];
}

/** Diálogo de creación/edición de casos. El cuerpo se remonta (key) al abrir para reiniciar el estado. */
export function CasoForm({ abierto, onCerrar, caso = null, brotes, ipsOpciones }: CasoFormProps) {
  return (
    <Dialog open={abierto} onOpenChange={(o) => !o && onCerrar()}>
      <DialogContent className="sm:max-w-3xl max-h-[88vh] overflow-y-auto">
        <CasoFormCuerpo
          key={`${abierto ? "abierto" : "cerrado"}-${caso?.id ?? "nuevo"}`}
          onCerrar={onCerrar}
          caso={caso}
          brotes={brotes}
          ipsOpciones={ipsOpciones}
        />
      </DialogContent>
    </Dialog>
  );
}

function CasoFormCuerpo({ onCerrar, caso = null, brotes, ipsOpciones }: Omit<CasoFormProps, "abierto">) {
  const queryClient = useQueryClient();
  const { responsable } = useResponsableStore();
  const [form, setForm] = useState<FormState>(estadoInicial(caso));
  // Motivo opcional del cambio (obligatorio si el guardado toca campos sensibles)
  const [motivoCambio, setMotivoCambio] = useState("");
  // Reintento pidiendo motivo cuando la API responde 400 por cambio sensible
  const [errorMotivo, setErrorMotivo] = useState<string | null>(null);
  const [dialogoMotivoAbierto, setDialogoMotivoAbierto] = useState(false);

  function set<K extends keyof FormState>(campo: K, valor: FormState[K]) {
    setForm((f) => ({ ...f, [campo]: valor }));
  }

  function toggleDispositivo(value: string, activo: boolean) {
    setForm((f) => ({
      ...f,
      dispositivos: activo ? [...f.dispositivos, value] : f.dispositivos.filter((d) => d !== value),
    }));
  }

  const txt = (v: string): string | null => (v.trim() === "" ? null : v.trim());
  const num = (v: string): number | null => (v.trim() === "" || isNaN(Number(v)) ? null : Math.round(Number(v)));

  const guardarMut = useMutation({
    mutationFn: async (motivo?: string) => {
      const esOtroMicro = form.microorganismo === "Otro";
      const payload: Record<string, unknown> = {
        broteId: form.broteId === "" ? null : form.broteId,
        ipsId: form.ipsId === "" ? null : form.ipsId,
        sivigilaId: txt(form.sivigilaId),
        semanaEpidemiologica: num(form.semanaEpidemiologica),
        fuente: form.fuente,
        nombres: form.nombres.trim(),
        apellidos: txt(form.apellidos),
        tipoDocumento: txt(form.tipoDocumento),
        numeroDocumento: txt(form.numeroDocumento),
        fechaNacimiento: txt(form.fechaNacimiento),
        edad: num(form.edad),
        unidadEdad: txt(form.unidadEdad),
        sexo: txt(form.sexo),
        grupoPoblacional: txt(form.grupoPoblacional),
        municipioResidencia: txt(form.municipioResidencia),
        servicioDiagnostico: txt(form.servicioDiagnostico),
        servicio48h: txt(form.servicio48h),
        fechaIngresoIps: txt(form.fechaIngresoIps),
        fechaIngresoServicio: txt(form.fechaIngresoServicio),
        diagnosticoBase: txt(form.diagnosticoBase),
        fechaInicioSintomas: txt(form.fechaInicioSintomas),
        fechaTomaMuestra: txt(form.fechaTomaMuestra),
        microorganismo: esOtroMicro ? txt(form.otroMicro) : txt(form.microorganismo),
        tipoMuestra: txt(form.tipoMuestra),
        diagnosticoIaas: txt(form.diagnosticoIaas),
        tipoClasificacion: form.tipoClasificacion,
        clasificacionIaas: txt(form.clasificacionIaas),
        esCasoIndice: form.esCasoIndice,
        esCasoPrimario: form.esCasoPrimario,
        perfilResistencia: txt(form.perfilResistencia),
        dispositivos: form.dispositivos,
        medicamentosComunes: txt(form.medicamentosComunes),
        antibioticos: txt(form.antibioticos),
        comorbilidades: txt(form.comorbilidades),
        estadoPaciente: form.estadoPaciente,
        fechaDefuncion: form.estadoPaciente === "FALLECIDO" ? txt(form.fechaDefuncion) : null,
        notas: txt(form.notas),
      };
      // Preserva el campo que no se edita en el formulario
      if (caso?.procedimientosInvasivos) payload.procedimientosInvasivos = caso.procedimientosInvasivos;

      const url = caso ? `/api/casos/${caso.id}` : "/api/casos";
      const r = await fetchAudit(url, caso ? "PUT" : "POST", {
        responsable,
        // La creación y la edición registran campos sensibles: el motivo es obligatorio
        motivo: motivo ?? (motivoCambio.trim() || undefined),
        body: payload,
      });
      if (!r.ok) throw new Error(await leerError(r));
      return r.json().catch(() => null);
    },
    onSuccess: () => {
      toast.success(caso ? "Caso actualizado correctamente" : "Caso registrado correctamente");
      queryClient.invalidateQueries({ queryKey: ["casos"] });
      queryClient.invalidateQueries({ queryKey: ["brotes"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setDialogoMotivoAbierto(false);
      onCerrar();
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

  function manejarSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.nombres.trim()) {
      toast.error("El nombre del paciente es obligatorio");
      return;
    }
    if (motivoCambio.trim().length >= 5) {
      guardarMut.mutate(motivoCambio.trim());
      return;
    }
    // El registro y la edición tocan campos sensibles (clasificación, estado del
    // paciente): la API exige motivo explícito, por lo que se pide ANTES de enviar
    // y así se evita registrar un intento fallido en la auditoría.
    setErrorMotivo(null);
    setDialogoMotivoAbierto(true);
  }

  const esOtroMicro = form.microorganismo !== "" && !MICROORGANISMOS.includes(form.microorganismo);

  return (
    <>
      <DialogHeader className="text-left">
          <DialogTitle>{caso ? "Editar caso" : "Nuevo caso IAAS"}</DialogTitle>
          <DialogDescription>
            {caso
              ? "Actualice los datos del caso en la matriz de caracterización (Anexo 1 del protocolo)."
              : "Complete la matriz de caracterización del caso (Anexo 1 del protocolo). Los campos con asterisco son obligatorios."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={manejarSubmit} className="space-y-6">
          {/* 1. Datos del paciente */}
          <Seccion n={1} titulo="Datos del paciente">
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Nombres" requerido>
                <Input
                  value={form.nombres}
                  onChange={(e) => set("nombres", e.target.value)}
                  placeholder="Nombres del paciente"
                  maxLength={120}
                />
              </Campo>
              <Campo etiqueta="Apellidos">
                <Input
                  value={form.apellidos}
                  onChange={(e) => set("apellidos", e.target.value)}
                  placeholder="Apellidos del paciente"
                  maxLength={120}
                />
              </Campo>
              <Campo etiqueta="Tipo de documento">
                <Select value={form.tipoDocumento} onValueChange={(v) => set("tipoDocumento", v === VACIO ? "" : v)}>
                  <SelectTrigger className="w-full" aria-label="Tipo de documento">
                    <SelectValue placeholder="— Sin dato —" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={VACIO}>— Sin dato —</SelectItem>
                    {TIPOS_DOCUMENTO.map((t) => (
                      <SelectItem key={t.value} value={t.value}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Campo>
              <Campo etiqueta="Número de documento">
                <Input
                  value={form.numeroDocumento}
                  onChange={(e) => set("numeroDocumento", e.target.value)}
                  placeholder="Ej. 1020304050"
                  className="font-mono"
                  maxLength={20}
                />
              </Campo>
              <Campo etiqueta="Fecha de nacimiento">
                <Input type="date" value={form.fechaNacimiento} onChange={(e) => set("fechaNacimiento", e.target.value)} />
              </Campo>
              <Campo etiqueta="Edad y unidad">
                <div className="flex gap-2">
                  <Input
                    type="number"
                    min={0}
                    max={130}
                    value={form.edad}
                    onChange={(e) => set("edad", e.target.value)}
                    placeholder="Edad"
                    className="w-24"
                  />
                  <Select value={form.unidadEdad} onValueChange={(v) => set("unidadEdad", v === VACIO ? "" : v)}>
                    <SelectTrigger className="w-full" aria-label="Unidad de edad">
                      <SelectValue placeholder="Unidad" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={VACIO}>— Sin dato —</SelectItem>
                      <SelectItem value="ANIOS">Años</SelectItem>
                      <SelectItem value="MESES">Meses</SelectItem>
                      <SelectItem value="DIAS">Días</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </Campo>
              <Campo etiqueta="Sexo">
                <Select value={form.sexo} onValueChange={(v) => set("sexo", v === VACIO ? "" : v)}>
                  <SelectTrigger className="w-full" aria-label="Sexo">
                    <SelectValue placeholder="— Sin dato —" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={VACIO}>— Sin dato —</SelectItem>
                    <SelectItem value="M">Masculino</SelectItem>
                    <SelectItem value="F">Femenino</SelectItem>
                  </SelectContent>
                </Select>
              </Campo>
              <Campo etiqueta="Grupo poblacional">
                <Select value={form.grupoPoblacional} onValueChange={(v) => set("grupoPoblacional", v === VACIO ? "" : v)}>
                  <SelectTrigger className="w-full" aria-label="Grupo poblacional">
                    <SelectValue placeholder="— Sin dato —" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={VACIO}>— Sin dato —</SelectItem>
                    {GRUPOS_POBLACIONALES_CASO.map((g) => (
                      <SelectItem key={g.value} value={g.value}>
                        {g.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Campo>
              <Campo etiqueta="Municipio de residencia" className="sm:col-span-2">
                <Input
                  value={form.municipioResidencia}
                  onChange={(e) => set("municipioResidencia", e.target.value)}
                  placeholder="Ej. Villavicencio"
                  maxLength={80}
                />
              </Campo>
            </div>
          </Seccion>

          {/* 2. Atención institucional */}
          <Seccion n={2} titulo="Atención institucional">
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="IPS de atención" className="sm:col-span-2">
                <Select value={form.ipsId} onValueChange={(v) => set("ipsId", v === VACIO ? "" : v)}>
                  <SelectTrigger className="w-full" aria-label="IPS de atención">
                    <SelectValue placeholder="— Sin IPS asignada (recomendado asignar una) —" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={VACIO}>— Sin IPS asignada —</SelectItem>
                    {ipsOpciones.map((i) => (
                      <SelectItem key={i.id} value={i.id}>
                        {i.nombre}
                        {i.municipio ? ` (${i.municipio})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Campo>
              <Campo etiqueta="Servicio al diagnóstico">
                <Select value={form.servicioDiagnostico} onValueChange={(v) => set("servicioDiagnostico", v === VACIO ? "" : v)}>
                  <SelectTrigger className="w-full" aria-label="Servicio al diagnóstico">
                    <SelectValue placeholder="— Sin dato —" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={VACIO}>— Sin dato —</SelectItem>
                    {SERVICIOS.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Campo>
              <Campo etiqueta="Servicio 48 h antes del diagnóstico">
                <Select value={form.servicio48h} onValueChange={(v) => set("servicio48h", v === VACIO ? "" : v)}>
                  <SelectTrigger className="w-full" aria-label="Servicio 48 horas antes">
                    <SelectValue placeholder="— Sin dato —" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={VACIO}>— Sin dato —</SelectItem>
                    {SERVICIOS.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Campo>
              <Campo etiqueta="Fecha de ingreso a la IPS">
                <Input type="date" value={form.fechaIngresoIps} onChange={(e) => set("fechaIngresoIps", e.target.value)} />
              </Campo>
              <Campo etiqueta="Fecha de ingreso al servicio">
                <Input
                  type="date"
                  value={form.fechaIngresoServicio}
                  onChange={(e) => set("fechaIngresoServicio", e.target.value)}
                />
              </Campo>
              <Campo etiqueta="ID del sistema de vigilancia">
                <Input
                  value={form.sivigilaId}
                  onChange={(e) => set("sivigilaId", e.target.value)}
                  placeholder="Identificador de la notificación"
                  className="font-mono"
                  maxLength={60}
                />
              </Campo>
              <Campo etiqueta="Semana epidemiológica">
                <Input
                  type="number"
                  min={1}
                  max={53}
                  value={form.semanaEpidemiologica}
                  onChange={(e) => set("semanaEpidemiologica", e.target.value)}
                  placeholder="Ej. 23"
                />
              </Campo>
              <Campo etiqueta="Fuente del registro" className="sm:col-span-2">
                <RadioGroup
                  value={form.fuente}
                  onValueChange={(v) => set("fuente", v)}
                  className="flex flex-col gap-2 sm:flex-row"
                >
                  <label
                    className={cn(
                      "flex flex-1 cursor-pointer items-center gap-3 rounded-lg border p-3",
                      form.fuente === "MANUAL" ? "border-teal-400 bg-teal-50/60" : "border-zinc-200"
                    )}
                  >
                    <RadioGroupItem value="MANUAL" />
                    <span className="text-sm font-medium">Registro manual</span>
                    <span className="text-xs text-muted-foreground">Digitado por el equipo de vigilancia</span>
                  </label>
                  <label
                    className={cn(
                      "flex flex-1 cursor-pointer items-center gap-3 rounded-lg border p-3",
                      form.fuente === "SIVIGILA" ? "border-teal-400 bg-teal-50/60" : "border-zinc-200"
                    )}
                  >
                    <RadioGroupItem value="SIVIGILA" />
                    <span className="text-sm font-medium">Sistema de vigilancia</span>
                    <span className="text-xs text-muted-foreground">Proveniente del sistema de notificación</span>
                  </label>
                </RadioGroup>
              </Campo>
            </div>
          </Seccion>

          {/* 3. Información clínica */}
          <Seccion n={3} titulo="Información clínica">
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Diagnóstico base">
                <Input
                  value={form.diagnosticoBase}
                  onChange={(e) => set("diagnosticoBase", e.target.value)}
                  placeholder="Motivo de ingreso / enfermedad base"
                  maxLength={200}
                />
              </Campo>
              <Campo etiqueta="Comorbilidades">
                <Input
                  value={form.comorbilidades}
                  onChange={(e) => set("comorbilidades", e.target.value)}
                  placeholder="Ej. DM2, EPOC, cáncer…"
                  maxLength={300}
                />
              </Campo>
              <Campo etiqueta="Fecha de inicio de síntomas">
                <Input
                  type="date"
                  value={form.fechaInicioSintomas}
                  onChange={(e) => set("fechaInicioSintomas", e.target.value)}
                />
              </Campo>
              <Campo etiqueta="Fecha de toma de muestra">
                <Input type="date" value={form.fechaTomaMuestra} onChange={(e) => set("fechaTomaMuestra", e.target.value)} />
              </Campo>
              <Campo etiqueta="Tipo de muestra">
                <Select value={form.tipoMuestra} onValueChange={(v) => set("tipoMuestra", v === VACIO ? "" : v)}>
                  <SelectTrigger className="w-full" aria-label="Tipo de muestra">
                    <SelectValue placeholder="— Sin dato —" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={VACIO}>— Sin dato —</SelectItem>
                    {TIPOS_MUESTRA.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Campo>
              <Campo etiqueta="Microorganismo aislado">
                <Select
                  value={esOtroMicro ? "Otro" : form.microorganismo}
                  onValueChange={(v) => {
                    if (v === VACIO) {
                      set("microorganismo", "");
                      set("otroMicro", "");
                    } else {
                      set("microorganismo", v);
                      set("otroMicro", "");
                    }
                  }}
                >
                  <SelectTrigger className="w-full" aria-label="Microorganismo">
                    <SelectValue placeholder="— Sin dato —" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={VACIO}>— Sin dato —</SelectItem>
                    {MICROORGANISMOS.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Campo>
              {form.microorganismo === "Otro" && (
                <Campo etiqueta="Especifique el microorganismo" className="sm:col-span-2">
                  <Input
                    value={form.otroMicro}
                    onChange={(e) => set("otroMicro", e.target.value)}
                    placeholder="Nombre del microorganismo no listado"
                    maxLength={120}
                  />
                </Campo>
              )}
              <Campo etiqueta="Perfil de resistencia">
                <Select value={form.perfilResistencia} onValueChange={(v) => set("perfilResistencia", v === VACIO ? "" : v)}>
                  <SelectTrigger className="w-full" aria-label="Perfil de resistencia">
                    <SelectValue placeholder="— Sin dato —" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={VACIO}>— Sin dato —</SelectItem>
                    {PERFILES_RESISTENCIA.map((p) => (
                      <SelectItem key={p} value={p}>
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Campo>
              <Campo etiqueta="Diagnóstico IAAS">
                <Select value={form.diagnosticoIaas} onValueChange={(v) => set("diagnosticoIaas", v === VACIO ? "" : v)}>
                  <SelectTrigger className="w-full" aria-label="Diagnóstico IAAS">
                    <SelectValue placeholder="— Sin dato —" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={VACIO}>— Sin dato —</SelectItem>
                    {DIAGNOSTICOS_IAAS.map((d) => (
                      <SelectItem key={d.value} value={d.value}>
                        {d.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Campo>
              <Campo etiqueta="Tipo de clasificación" className="sm:col-span-2">
                <RadioGroup
                  value={form.tipoClasificacion}
                  onValueChange={(v) => set("tipoClasificacion", v)}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                >
                  <label
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-lg border p-3",
                      form.tipoClasificacion === "INFECCION" ? "border-rose-300 bg-rose-50/60" : "border-zinc-200"
                    )}
                  >
                    <RadioGroupItem value="INFECCION" className="mt-1" />
                    <span>
                      <span className="block text-sm font-medium">Infección</span>
                      <span className="block text-xs text-muted-foreground">
                        El microorganismo produce enfermedad en el paciente
                      </span>
                    </span>
                  </label>
                  <label
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-lg border p-3",
                      form.tipoClasificacion === "COLONIZACION" ? "border-teal-400 bg-teal-50/60" : "border-zinc-200"
                    )}
                  >
                    <RadioGroupItem value="COLONIZACION" className="mt-1" />
                    <span>
                      <span className="block text-sm font-medium">Colonización</span>
                      <span className="block text-xs text-muted-foreground">
                        Portador del microorganismo sin enfermedad atribuible
                      </span>
                    </span>
                  </label>
                </RadioGroup>
              </Campo>
              <Campo etiqueta="Clasificación IAAS">
                <Select value={form.clasificacionIaas} onValueChange={(v) => set("clasificacionIaas", v === VACIO ? "" : v)}>
                  <SelectTrigger className="w-full" aria-label="Clasificación IAAS">
                    <SelectValue placeholder="— Sin dato —" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={VACIO}>— Sin dato —</SelectItem>
                    <SelectItem value="PRIMARIA">Primaria</SelectItem>
                    <SelectItem value="REINCIDENTE">Reincidente</SelectItem>
                  </SelectContent>
                </Select>
              </Campo>
              <Campo etiqueta="Estado del paciente">
                <Select value={form.estadoPaciente} onValueChange={(v) => set("estadoPaciente", v)}>
                  <SelectTrigger className="w-full" aria-label="Estado del paciente">
                    <SelectValue placeholder="Hospitalizado" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="HOSPITALIZADO">Hospitalizado</SelectItem>
                    <SelectItem value="EGRESADO">Egresado</SelectItem>
                    <SelectItem value="FALLECIDO">Fallecido</SelectItem>
                  </SelectContent>
                </Select>
              </Campo>
              {form.estadoPaciente === "FALLECIDO" && (
                <Campo etiqueta="Fecha de defunción" className="sm:col-span-2">
                  <Input type="date" value={form.fechaDefuncion} onChange={(e) => set("fechaDefuncion", e.target.value)} />
                </Campo>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:col-span-2">
                <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
                  <div>
                    <Label htmlFor="esCasoIndice" className="text-sm font-medium">
                      Caso índice
                    </Label>
                    <p className="text-xs text-muted-foreground mt-0.5">Primer caso que genera la alerta del brote</p>
                  </div>
                  <Switch id="esCasoIndice" checked={form.esCasoIndice} onCheckedChange={(v) => set("esCasoIndice", v)} />
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
                  <div>
                    <Label htmlFor="esCasoPrimario" className="text-sm font-medium">
                      Caso primario
                    </Label>
                    <p className="text-xs text-muted-foreground mt-0.5">Primer caso de la cadena de transmisión</p>
                  </div>
                  <Switch id="esCasoPrimario" checked={form.esCasoPrimario} onCheckedChange={(v) => set("esCasoPrimario", v)} />
                </div>
              </div>
              <Campo etiqueta="Dispositivos presentes al diagnóstico" className="sm:col-span-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {DISPOSITIVOS.map((d) => (
                    <label
                      key={d.value}
                      className={cn(
                        "flex cursor-pointer items-center gap-2.5 rounded-lg border p-2.5 transition-colors",
                        form.dispositivos.includes(d.value)
                          ? "border-teal-300 bg-teal-50/60"
                          : "border-zinc-200 hover:bg-muted/50"
                      )}
                    >
                      <Checkbox
                        checked={form.dispositivos.includes(d.value)}
                        onCheckedChange={(v) => toggleDispositivo(d.value, v === true)}
                        aria-label={d.label}
                      />
                      <span className="text-sm">{d.label}</span>
                    </label>
                  ))}
                </div>
              </Campo>
              <Campo etiqueta="Medicamentos comunes">
                <Input
                  value={form.medicamentosComunes}
                  onChange={(e) => set("medicamentosComunes", e.target.value)}
                  placeholder="Medicamentos que recibía el paciente"
                  maxLength={300}
                />
              </Campo>
              <Campo etiqueta="Antibióticos">
                <Input
                  value={form.antibioticos}
                  onChange={(e) => set("antibioticos", e.target.value)}
                  placeholder="Antibióticos previos o actuales"
                  maxLength={300}
                />
              </Campo>
              <Campo etiqueta="Notas de la caracterización" className="sm:col-span-2">
                <Textarea
                  value={form.notas}
                  onChange={(e) => set("notas", e.target.value)}
                  placeholder="Observaciones adicionales del caso"
                  rows={3}
                  maxLength={2000}
                />
              </Campo>
            </div>
          </Seccion>

          {/* 4. Vinculación a brote */}
          <Seccion n={4} titulo="Vinculación a brote">
            <Campo etiqueta="Brote asociado">
              <Select value={form.broteId} onValueChange={(v) => set("broteId", v === VACIO ? "" : v)}>
                <SelectTrigger className="w-full" aria-label="Brote asociado">
                  <SelectValue placeholder="Sin brote (caso individual)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={VACIO}>Sin brote (caso individual)</SelectItem>
                  {brotes.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.codigo}
                      {b.microorganismo ? ` — ${b.microorganismo}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
          </Seccion>

          {/* 5. Motivo del cambio (creación y edición: la API exige motivo) */}
          <Seccion n={5} titulo="Trazabilidad del cambio">
            <Campo etiqueta="Motivo del cambio (obligatorio)">
              <Textarea
                value={motivoCambio}
                onChange={(e) => setMotivoCambio(e.target.value)}
                placeholder="Razón del registro o la edición: carga inicial de la investigación, corrección de laboratorio, actualización de la investigación, error de digitación…"
                rows={3}
                maxLength={500}
                aria-describedby="caso-motivo-ayuda"
              />
              <p id="caso-motivo-ayuda" className="text-xs text-muted-foreground">
                La clasificación, el estado del paciente, las fechas epidemiológicas y la pertenencia al brote son información
                sensible: el motivo se conserva con el responsable y los valores anteriores y posteriores.
              </p>
            </Campo>
          </Seccion>

          <div className="sticky bottom-0 -mx-6 border-t bg-background px-6 py-3 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <div className="flex items-center gap-2 text-xs text-muted-foreground sm:mr-auto self-center">
              <span className="sr-only">Responsable registrado: </span>
              <Badge variant="outline" className="font-normal">
                {responsable.trim() === "" ? "(responsable no registrado)" : responsable}
              </Badge>
            </div>
            <Button type="button" variant="outline" onClick={onCerrar} disabled={guardarMut.isPending}>
              Cancelar
            </Button>
            <Button type="submit" className="bg-teal-600 hover:bg-teal-700" disabled={guardarMut.isPending}>
              {guardarMut.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Guardando…
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" /> {caso ? "Guardar cambios" : "Registrar caso"}
                </>
              )}
            </Button>
          </div>
        </form>

        {/* Reintento con motivo: la API rechazó un cambio sensible sin él */}
        <DialogoMotivo
          open={dialogoMotivoAbierto}
          onOpenChange={(o) => {
            setDialogoMotivoAbierto(o);
            if (!o) setErrorMotivo(null);
          }}
          titulo={caso ? "Motivo de la edición del caso" : "Motivo del registro del caso"}
          descripcion={
            (errorMotivo ? `${errorMotivo} ` : "") +
            (caso
              ? "Es obligatorio si modifica la clasificación, el estado del paciente, las fechas o la pertenencia al brote."
              : "La clasificación y el estado del paciente se registran como información sensible desde la creación del caso.")
          }
          textoBoton="Guardar con motivo"
          cargando={guardarMut.isPending}
          onConfirmar={(motivo) => guardarMut.mutate(motivo)}
        />
      </>
  );
}

// ---------- Piezas internas ----------

function Seccion({ n, titulo, children }: { n: number; titulo: string; children: ReactNode }) {
  return (
    <section aria-label={titulo} className="space-y-4">
      <div className="flex items-center gap-2.5">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-600 text-[11px] font-bold text-white">
          {n}
        </span>
        <h3 className="text-sm font-semibold text-foreground">{titulo}</h3>
      </div>
      {children}
    </section>
  );
}

function Campo({
  etiqueta,
  requerido,
  className,
  children,
}: {
  etiqueta: string;
  requerido?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5 min-w-0", className)}>
      <p className="text-xs font-medium text-foreground">
        {etiqueta}
        {requerido && <span className="text-rose-600"> *</span>}
      </p>
      {children}
    </div>
  );
}
