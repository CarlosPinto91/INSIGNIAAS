"use client";

// Diálogo de creación / edición de caso dentro de un brote (matriz de
// caracterización, Anexo 1 del protocolo).
import {
  Input,
  Label,
  Textarea,
  Checkbox,
  Switch,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/controles";
import type { SeguimientoCaso } from "../campos-caso";
import {
  actualizarCampo,
  Campo,
  CampoCatalogo,
  Opciones,
  PieFormulario,
  useMotivoCambio,
} from "../formularios";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { DialogoMotivo } from "@/components/iaas/dialogo-motivo";
import { leerConfirmacion, fetchAudit, useResponsableStore } from "@/hooks/cliente-audit";
import * as catalogo from "@/lib/iaas/constants";
import { parseJsonArr } from "@/components/iaas/shared";
import { fechaInput, SIN_VALOR, type BroteDetalle, type CasoBrote } from "./tipos";

const ESTADOS_PACIENTE = [
  { value: "HOSPITALIZADO", label: "Hospitalizado" },
  { value: "EGRESADO", label: "Egresado" },
  { value: "FALLECIDO", label: "Fallecido" },
];

const UNIDADES_EDAD = [
  { value: "ANIOS", label: "Años" },
  { value: "MESES", label: "Meses" },
  { value: "DIAS", label: "Días" },
];

const CLASIFICACIONES_IAAS = [
  { value: "PRIMARIA", label: "Primaria" },
  { value: "REINCIDENTE", label: "Recurrente" },
];

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  brote: BroteDetalle;
  caso?: CasoBrote | null;
}

interface FormState extends SeguimientoCaso {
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
  sivigilaId: string;
  semanaEpidemiologica: string;
  servicioDiagnostico: string;
  servicio48h: string;
  fechaIngresoIps: string;
  fechaIngresoServicio: string;
  diagnosticoBase: string;
  comorbilidades: string;
  fechaInicioSintomas: string;
  fechaTomaMuestra: string;
  tipoMuestra: string;
  microorganismo: string;
  microorganismoOtro: string;
  notas: string;
}

function estadoInicial(caso?: CasoBrote | null): FormState {
  const microConocido = caso?.microorganismo
    ? catalogo.MICROORGANISMOS.includes(caso.microorganismo)
    : false;
  const datosPersonales = () => ({
    nombres: caso?.nombres ?? "",
    apellidos: caso?.apellidos ?? "",
    tipoDocumento: caso?.tipoDocumento ?? SIN_VALOR,
    numeroDocumento: caso?.numeroDocumento ?? "",
    fechaNacimiento: fechaInput(caso?.fechaNacimiento),
    edad: caso?.edad != null ? String(caso.edad) : "",
    unidadEdad: caso?.unidadEdad ?? "ANIOS",
    sexo: caso?.sexo ?? SIN_VALOR,
    grupoPoblacional: caso?.grupoPoblacional ?? SIN_VALOR,
    municipioResidencia: caso?.municipioResidencia ?? "",
    sivigilaId: caso?.sivigilaId ?? "",
    semanaEpidemiologica:
      caso?.semanaEpidemiologica != null ? String(caso.semanaEpidemiologica) : "",
    servicioDiagnostico: caso?.servicioDiagnostico ?? SIN_VALOR,
    servicio48h: caso?.servicio48h ?? SIN_VALOR,
    fechaIngresoIps: fechaInput(caso?.fechaIngresoIps),
    fechaIngresoServicio: fechaInput(caso?.fechaIngresoServicio),
  });
  return {
    ...datosPersonales(),
    diagnosticoBase: caso?.diagnosticoBase ?? "",
    comorbilidades: caso?.comorbilidades ?? "",
    fechaInicioSintomas: fechaInput(caso?.fechaInicioSintomas),
    fechaTomaMuestra: fechaInput(caso?.fechaTomaMuestra),
    tipoMuestra: caso?.tipoMuestra ?? SIN_VALOR,
    microorganismo: caso?.microorganismo
      ? microConocido
        ? caso.microorganismo
        : "Otro"
      : SIN_VALOR,
    microorganismoOtro: caso?.microorganismo && !microConocido ? caso.microorganismo : "",
    perfilResistencia: caso?.perfilResistencia ?? SIN_VALOR,
    diagnosticoIaas: caso?.diagnosticoIaas ?? SIN_VALOR,
    tipoClasificacion: caso?.tipoClasificacion ?? "INFECCION",
    clasificacionIaas: caso?.clasificacionIaas ?? SIN_VALOR,
    esCasoIndice: caso?.esCasoIndice ?? false,
    esCasoPrimario: caso?.esCasoPrimario ?? false,
    dispositivos: caso ? parseJsonArr(caso.dispositivos) : [],
    medicamentosComunes: caso?.medicamentosComunes ?? "",
    antibioticos: caso?.antibioticos ?? "",
    estadoPaciente: caso?.estadoPaciente ?? "HOSPITALIZADO",
    fechaDefuncion: fechaInput(caso?.fechaDefuncion),
    notas: caso?.notas ?? "",
  };
}

export default function BroteCasoDialog({ open, onOpenChange, brote, caso }: Props) {
  const esEdicion = Boolean(caso);
  const qc = useQueryClient();
  const { responsable } = useResponsableStore();
  const [form, setForm] = useState<FormState>(() => estadoInicial(caso));
  const {
    motivoCambio,
    setMotivoCambio,
    errorMotivo,
    setErrorMotivo,
    dialogoMotivoAbierto,
    setDialogoMotivoAbierto,
    errorAlGuardar,
    guardarConMotivo,
  } = useMotivoCambio();

  const set = actualizarCampo(setForm);

  const toggleDispositivo = (disp: string, activo: boolean) => {
    setForm((f) => ({
      ...f,
      dispositivos: activo ? [...f.dispositivos, disp] : f.dispositivos.filter((d) => d !== disp),
    }));
  };

  const guardar = useMutation({
    mutationFn: async (motivo?: string) => {
      const datosPaciente = () => ({
        nombres: form.nombres,
        apellidos: form.apellidos || null,
        tipoDocumento: form.tipoDocumento === SIN_VALOR ? null : form.tipoDocumento,
        numeroDocumento: form.numeroDocumento || null,
        fechaNacimiento: form.fechaNacimiento || null,
        edad: form.edad === "" ? null : Number(form.edad),
        unidadEdad: form.unidadEdad,
        sexo: form.sexo === SIN_VALOR ? null : form.sexo,
        grupoPoblacional: form.grupoPoblacional === SIN_VALOR ? null : form.grupoPoblacional,
        municipioResidencia: form.municipioResidencia || null,
        servicioDiagnostico:
          form.servicioDiagnostico === SIN_VALOR ? null : form.servicioDiagnostico,
        servicio48h: form.servicio48h === SIN_VALOR ? null : form.servicio48h,
        fechaIngresoIps: form.fechaIngresoIps || null,
        fechaIngresoServicio: form.fechaIngresoServicio || null,
        diagnosticoBase: form.diagnosticoBase || null,
        comorbilidades: form.comorbilidades || null,
      });
      const datosClinicos = () => ({
        fechaInicioSintomas: form.fechaInicioSintomas || null,
        fechaTomaMuestra: form.fechaTomaMuestra || null,
        tipoMuestra: form.tipoMuestra === SIN_VALOR ? null : form.tipoMuestra,
        microorganismo:
          form.microorganismo === SIN_VALOR
            ? null
            : form.microorganismo === "Otro"
              ? form.microorganismoOtro || null
              : form.microorganismo,
        perfilResistencia: form.perfilResistencia === SIN_VALOR ? null : form.perfilResistencia,
        diagnosticoIaas: form.diagnosticoIaas === SIN_VALOR ? null : form.diagnosticoIaas,
        tipoClasificacion: form.tipoClasificacion,
        clasificacionIaas: form.clasificacionIaas === SIN_VALOR ? null : form.clasificacionIaas,
        esCasoIndice: form.esCasoIndice,
        esCasoPrimario: form.esCasoPrimario,
        dispositivos: form.dispositivos,
        medicamentosComunes: form.medicamentosComunes || null,
        antibioticos: form.antibioticos || null,
        estadoPaciente: form.estadoPaciente,
        fechaDefuncion: form.estadoPaciente === "FALLECIDO" ? form.fechaDefuncion || null : null,
        notas: form.notas || null,
      });
      const body = {
        broteId: brote.id,
        ipsId: caso?.ipsId ?? brote.ipsId,
        sivigilaId: form.sivigilaId || null,
        semanaEpidemiologica:
          form.semanaEpidemiologica === "" ? null : Number(form.semanaEpidemiologica),
        fuente: caso?.fuente ?? "MANUAL",
        ...datosPaciente(),
        ...datosClinicos(),
      };
      const url = caso ? `/api/casos/${caso.id}` : "/api/casos";
      const r = await fetchAudit(url, caso ? "PUT" : "POST", {
        responsable,
        motivo: motivo ?? (motivoCambio.trim() || undefined),
        body,
      });
      return leerConfirmacion(r);
    },
    onSuccess: () => {
      toast.success(esEdicion ? "Caso actualizado" : "Caso agregado al brote");
      qc.invalidateQueries({ queryKey: ["brote", brote.id] });
      qc.invalidateQueries({ queryKey: ["brotes"] });
      qc.invalidateQueries({ queryKey: ["casos"] });
      setDialogoMotivoAbierto(false);
      onOpenChange(false);
    },
    onError: errorAlGuardar,
  });

  const enviar = () => {
    if (!form.nombres.trim()) {
      toast.error("El nombre del paciente es obligatorio");
      return;
    }
    if (form.microorganismo === "Otro" && !form.microorganismoOtro.trim()) {
      toast.error("Escriba el nombre del microorganismo");
      return;
    }
    if (form.estadoPaciente === "FALLECIDO" && !form.fechaDefuncion) {
      toast.error("Registre la fecha de defunción del caso fallecido");
      return;
    }
    guardarConMotivo(guardar.mutate);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{esEdicion ? "Editar caso del brote" : "Nuevo caso del brote"}</DialogTitle>
          <DialogDescription>
            {brote.codigo} — {brote.ips.nombre}. Matriz de caracterización (Anexo 1 del protocolo).
          </DialogDescription>
        </DialogHeader>

        {/* Datos del paciente */}
        <fieldset className="space-y-4">
          <legend className="text-sm font-semibold text-teal-800 mb-1">Datos del paciente</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <Campo label="Nombres" requerido>
              <Input value={form.nombres} onChange={(e) => set("nombres", e.target.value)} />
            </Campo>
            <Campo label="Apellidos">
              <Input value={form.apellidos} onChange={(e) => set("apellidos", e.target.value)} />
            </Campo>
            <CampoCatalogo
              etiqueta="Tipo de documento"
              opciones={catalogo.TIPOS_DOCUMENTO}
              valor={form.tipoDocumento}
              cambiar={(v) => set("tipoDocumento", v)}
              vacio={SIN_VALOR}
            />
            <Campo label="Número de documento">
              <Input
                value={form.numeroDocumento}
                onChange={(e) => set("numeroDocumento", e.target.value)}
              />
            </Campo>
            <Campo label="Fecha de nacimiento">
              <Input
                type="date"
                value={form.fechaNacimiento}
                onChange={(e) => set("fechaNacimiento", e.target.value)}
              />
            </Campo>
            <div className="grid grid-cols-2 gap-2">
              <Campo label="Edad">
                <Input
                  type="number"
                  min={0}
                  value={form.edad}
                  onChange={(e) => set("edad", e.target.value)}
                />
              </Campo>
              <Campo label="Unidad">
                <Select value={form.unidadEdad} onValueChange={(v) => set("unidadEdad", v)}>
                  <Opciones etiqueta="Unidad de edad" opciones={UNIDADES_EDAD} />
                </Select>
              </Campo>
            </div>
            <Campo label="Sexo">
              <Select value={form.sexo} onValueChange={(v) => set("sexo", v)}>
                <SelectTrigger aria-label="Sexo" className="w-full">
                  <SelectValue placeholder="Sin definir" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SIN_VALOR}>— Sin definir —</SelectItem>
                  <SelectItem value="M">Masculino</SelectItem>
                  <SelectItem value="F">Femenino</SelectItem>
                </SelectContent>
              </Select>
            </Campo>
            <CampoCatalogo
              etiqueta="Grupo poblacional"
              opciones={catalogo.GRUPOS_POBLACIONALES_CASO}
              valor={form.grupoPoblacional}
              cambiar={(v) => set("grupoPoblacional", v)}
              vacio={SIN_VALOR}
            />
            <Campo label="Municipio de residencia">
              <Input
                value={form.municipioResidencia}
                onChange={(e) => set("municipioResidencia", e.target.value)}
              />
            </Campo>
          </div>
        </fieldset>

        {/* Atención */}
        <fieldset className="space-y-4 border-t pt-4">
          <legend className="text-sm font-semibold text-teal-800 mb-1">Atención en salud</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <CampoCatalogo
              etiqueta="Servicio del diagnóstico"
              opciones={catalogo.SERVICIOS}
              valor={form.servicioDiagnostico}
              cambiar={(v) => set("servicioDiagnostico", v)}
              vacio={SIN_VALOR}
            />
            <Campo label="Servicio 48 h antes del diagnóstico">
              <Select value={form.servicio48h} onValueChange={(v) => set("servicio48h", v)}>
                <Opciones
                  etiqueta="Servicio 48 horas antes del diagnóstico"
                  opciones={catalogo.SERVICIOS}
                  vacio={SIN_VALOR}
                  textoVacio="— Sin definir —"
                  placeholder="Sin definir"
                />
              </Select>
            </Campo>
            <Campo label="Fecha de ingreso a la IPS">
              <Input
                type="date"
                value={form.fechaIngresoIps}
                onChange={(e) => set("fechaIngresoIps", e.target.value)}
              />
            </Campo>
            <Campo label="Fecha de ingreso al servicio">
              <Input
                type="date"
                value={form.fechaIngresoServicio}
                onChange={(e) => set("fechaIngresoServicio", e.target.value)}
              />
            </Campo>
            <Campo label="Identificador del sistema de vigilancia">
              <Input
                value={form.sivigilaId}
                onChange={(e) => set("sivigilaId", e.target.value)}
                placeholder="FIS-… (si aplica)"
              />
            </Campo>
            <Campo label="Semana epidemiológica">
              <Input
                type="number"
                min={1}
                max={53}
                value={form.semanaEpidemiologica}
                onChange={(e) => set("semanaEpidemiologica", e.target.value)}
              />
            </Campo>
          </div>
        </fieldset>

        {/* Clínico */}
        <fieldset className="space-y-4 border-t pt-4">
          <legend className="text-sm font-semibold text-teal-800 mb-1">
            Información clínica y de laboratorio
          </legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <Campo label="Diagnóstico base" className="sm:col-span-2">
              <Input
                value={form.diagnosticoBase}
                onChange={(e) => set("diagnosticoBase", e.target.value)}
              />
            </Campo>
            <Campo label="Fecha de inicio de síntomas">
              <Input
                type="date"
                value={form.fechaInicioSintomas}
                onChange={(e) => set("fechaInicioSintomas", e.target.value)}
              />
            </Campo>
            <Campo label="Comorbilidades" className="sm:col-span-2">
              <Input
                value={form.comorbilidades}
                onChange={(e) => set("comorbilidades", e.target.value)}
              />
            </Campo>
            <Campo label="Fecha de toma de muestra">
              <Input
                type="date"
                value={form.fechaTomaMuestra}
                onChange={(e) => set("fechaTomaMuestra", e.target.value)}
              />
            </Campo>
            <CampoCatalogo
              etiqueta="Tipo de muestra"
              opciones={catalogo.TIPOS_MUESTRA}
              valor={form.tipoMuestra}
              cambiar={(v) => set("tipoMuestra", v)}
              vacio={SIN_VALOR}
            />
            <CampoCatalogo
              etiqueta="Microorganismo"
              opciones={catalogo.MICROORGANISMOS}
              valor={form.microorganismo}
              cambiar={(v) => set("microorganismo", v)}
              vacio={SIN_VALOR}
            />
            {form.microorganismo === "Otro" && (
              <Campo label="Nombre del microorganismo" requerido>
                <Input
                  value={form.microorganismoOtro}
                  onChange={(e) => set("microorganismoOtro", e.target.value)}
                />
              </Campo>
            )}
            <CampoCatalogo
              etiqueta="Perfil de resistencia"
              opciones={catalogo.PERFILES_RESISTENCIA}
              valor={form.perfilResistencia}
              cambiar={(v) => set("perfilResistencia", v)}
              vacio={SIN_VALOR}
              className="sm:col-span-2"
            />
            <CampoCatalogo
              etiqueta="Diagnóstico IAAS"
              opciones={catalogo.DIAGNOSTICOS_IAAS}
              valor={form.diagnosticoIaas}
              cambiar={(v) => set("diagnosticoIaas", v)}
              vacio={SIN_VALOR}
            />
            <CampoCatalogo
              etiqueta="Clasificación IAAS"
              opciones={CLASIFICACIONES_IAAS}
              valor={form.clasificacionIaas}
              cambiar={(v) => set("clasificacionIaas", v)}
              vacio={SIN_VALOR}
            />

            <div className="sm:col-span-3 space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                Tipo de clasificación
              </Label>
              <RadioGroup
                value={form.tipoClasificacion}
                onValueChange={(v) => set("tipoClasificacion", v)}
                aria-label="Tipo de clasificación"
                className="flex flex-col sm:flex-row gap-3"
              >
                <label className="flex items-center gap-2 rounded-lg border px-3 py-2 cursor-pointer has-[[data-state=checked]]:border-teal-400 has-[[data-state=checked]]:bg-teal-50/60">
                  <RadioGroupItem value="INFECCION" />
                  <span className="text-sm font-medium">Infección</span>
                </label>
                <label className="flex items-center gap-2 rounded-lg border px-3 py-2 cursor-pointer has-[[data-state=checked]]:border-teal-400 has-[[data-state=checked]]:bg-teal-50/60">
                  <RadioGroupItem value="COLONIZACION" />
                  <span className="text-sm font-medium">Colonización</span>
                </label>
              </RadioGroup>
            </div>

            <div className="sm:col-span-3 flex flex-col sm:flex-row gap-3">
              <label className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 flex-1 cursor-pointer">
                <span className="text-sm">Caso índice (primero en enfermar)</span>
                <Switch
                  checked={form.esCasoIndice}
                  onCheckedChange={(v) => set("esCasoIndice", v)}
                />
              </label>
              <label className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 flex-1 cursor-pointer">
                <span className="text-sm">Caso primario</span>
                <Switch
                  checked={form.esCasoPrimario}
                  onCheckedChange={(v) => set("esCasoPrimario", v)}
                />
              </label>
            </div>

            <div className="sm:col-span-3 space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                Dispositivos invasivos asociados
              </Label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 rounded-lg border p-3">
                {catalogo.DISPOSITIVOS.map((d) => (
                  <label
                    key={d.value}
                    className="flex items-center gap-2 cursor-pointer min-h-[32px]"
                  >
                    <Checkbox
                      checked={form.dispositivos.includes(d.value)}
                      onCheckedChange={(v) => toggleDispositivo(d.value, v === true)}
                      aria-label={d.label}
                    />
                    <span className="text-sm leading-tight">{d.label}</span>
                  </label>
                ))}
              </div>
            </div>
            <Campo label="Medicamentos comunes">
              <Input
                value={form.medicamentosComunes}
                onChange={(e) => set("medicamentosComunes", e.target.value)}
              />
            </Campo>
            <Campo label="Antibióticos" className="sm:col-span-2">
              <Input
                value={form.antibioticos}
                onChange={(e) => set("antibioticos", e.target.value)}
              />
            </Campo>
            <Campo label="Estado del paciente">
              <Select value={form.estadoPaciente} onValueChange={(v) => set("estadoPaciente", v)}>
                <Opciones etiqueta="Estado del paciente" opciones={ESTADOS_PACIENTE} />
              </Select>
            </Campo>
            {form.estadoPaciente === "FALLECIDO" && (
              <Campo label="Fecha de defunción" requerido>
                <Input
                  type="date"
                  value={form.fechaDefuncion}
                  onChange={(e) => set("fechaDefuncion", e.target.value)}
                />
              </Campo>
            )}
          </div>
        </fieldset>

        <Campo label="Notas">
          <Textarea rows={2} value={form.notas} onChange={(e) => set("notas", e.target.value)} />
        </Campo>

        {/* Trazabilidad del cambio (creación y edición: la API exige motivo) */}
        <fieldset className="space-y-1.5 border-t pt-4">
          <legend className="text-sm font-semibold text-teal-800 mb-2">
            Trazabilidad del cambio
          </legend>
          <Campo label="Motivo del cambio (obligatorio)">
            <Textarea
              rows={3}
              value={motivoCambio}
              onChange={(e) => setMotivoCambio(e.target.value)}
              placeholder="Razón del registro o la edición: incorporación del caso a la investigación, corrección de laboratorio, actualización de la investigación, error de digitación…"
              maxLength={500}
            />
          </Campo>
          <p className="text-xs text-muted-foreground">
            La clasificación, el estado del paciente, las fechas y la pertenencia al brote son
            información sensible: el motivo se conserva con el responsable y los valores anteriores
            y posteriores.
          </p>
        </fieldset>

        <PieFormulario
          responsable={responsable}
          cancelar={() => onOpenChange(false)}
          enviar={enviar}
          guardando={guardar.isPending}
          accion={esEdicion ? "Guardar cambios" : "Agregar caso"}
        />
      </DialogContent>

      {/* Confirmación con motivo (creación y edición tocan campos sensibles) */}
      <DialogoMotivo
        open={dialogoMotivoAbierto}
        onOpenChange={(o) => {
          setDialogoMotivoAbierto(o);
          if (!o) setErrorMotivo(null);
        }}
        titulo={esEdicion ? "Motivo de la edición del caso" : "Motivo del registro del caso"}
        descripcion={
          (errorMotivo ? `${errorMotivo} ` : "") +
          (esEdicion
            ? "Es obligatorio si modifica la clasificación, el estado del paciente, las fechas o la pertenencia al brote."
            : "La clasificación y el estado del paciente se registran como información sensible desde la creación del caso.")
        }
        textoBoton="Guardar con motivo"
        cargando={guardar.isPending}
        onConfirmar={(motivo) => guardar.mutate(motivo)}
      />
    </Dialog>
  );
}
