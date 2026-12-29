import { toDate, toInt, toStringOrNull, erroresFechas } from "@/lib/iaas/api-helpers";

/** Fechas de calendario del caso con su etiqueta legible para los errores */
const FECHAS_CASO: Array<[campo: string, etiqueta: string]> = [
  ["fechaNacimiento", "fecha de nacimiento"],
  ["fechaIngresoIps", "fecha de ingreso a la IPS"],
  ["fechaIngresoServicio", "fecha de ingreso al servicio"],
  ["fechaInicioSintomas", "fecha de inicio de síntomas"],
  ["fechaTomaMuestra", "fecha de toma de muestra"],
  ["fechaDefuncion", "fecha de defunción"],
];

/** Valida los 6 campos de fecha del body (estricto: rechaza fechas imposibles) */
export function validarFechasCaso(body: Record<string, unknown>): string[] {
  const campos: Record<string, unknown> = {};
  for (const [campo, etiqueta] of FECHAS_CASO) campos[etiqueta] = body[campo];
  return erroresFechas(campos);
}

/** tipoClasificacion: valor reconocido o PENDIENTE (nunca se inventa INFECCION) */
function normalizarClasificacionCaso(v: unknown, fallback: string): string {
  const s = toStringOrNull(v);
  if (s === null) return fallback;
  return s === "INFECCION" || s === "COLONIZACION" || s === "PENDIENTE" ? s : "PENDIENTE";
}

/** estadoPaciente: valor reconocido o PENDIENTE (nunca se inventa HOSPITALIZADO) */
function normalizarEstadoCaso(v: unknown, fallback: string): string {
  const s = toStringOrNull(v);
  if (s === null) return fallback;
  return s === "HOSPITALIZADO" || s === "EGRESADO" || s === "FALLECIDO" || s === "PENDIENTE"
    ? s
    : "PENDIENTE";
}

export function camposCaso(
  body: Record<string, unknown>,
  previo?: {
    tipoClasificacion: string;
    estadoPaciente: string;
    esCasoIndice: boolean;
    esCasoPrimario: boolean;
  },
) {
  return {
    apellidos: toStringOrNull(body.apellidos),
    tipoDocumento: toStringOrNull(body.tipoDocumento),
    numeroDocumento: toStringOrNull(body.numeroDocumento),
    fechaNacimiento: toDate(body.fechaNacimiento),
    edad: toInt(body.edad),
    unidadEdad: toStringOrNull(body.unidadEdad),
    sexo: toStringOrNull(body.sexo),
    grupoPoblacional: toStringOrNull(body.grupoPoblacional),
    municipioResidencia: toStringOrNull(body.municipioResidencia),
    servicioDiagnostico: toStringOrNull(body.servicioDiagnostico),
    servicio48h: toStringOrNull(body.servicio48h),
    fechaIngresoIps: toDate(body.fechaIngresoIps),
    fechaIngresoServicio: toDate(body.fechaIngresoServicio),
    diagnosticoBase: toStringOrNull(body.diagnosticoBase),
    fechaInicioSintomas: toDate(body.fechaInicioSintomas),
    fechaTomaMuestra: toDate(body.fechaTomaMuestra),
    microorganismo: toStringOrNull(body.microorganismo),
    tipoMuestra: toStringOrNull(body.tipoMuestra),
    diagnosticoIaas: toStringOrNull(body.diagnosticoIaas),
    tipoClasificacion: normalizarClasificacionCaso(
      body.tipoClasificacion,
      previo ? previo.tipoClasificacion : "PENDIENTE",
    ),
    clasificacionIaas: toStringOrNull(body.clasificacionIaas),
    esCasoIndice:
      previo && body.esCasoIndice === undefined ? previo.esCasoIndice : Boolean(body.esCasoIndice),
    esCasoPrimario:
      previo && body.esCasoPrimario === undefined
        ? previo.esCasoPrimario
        : Boolean(body.esCasoPrimario),
    perfilResistencia: toStringOrNull(body.perfilResistencia),
    procedimientosInvasivos: Array.isArray(body.procedimientosInvasivos)
      ? JSON.stringify(body.procedimientosInvasivos)
      : toStringOrNull(body.procedimientosInvasivos),
    dispositivos: Array.isArray(body.dispositivos)
      ? JSON.stringify(body.dispositivos)
      : toStringOrNull(body.dispositivos),
    medicamentosComunes: toStringOrNull(body.medicamentosComunes),
    antibioticos: toStringOrNull(body.antibioticos),
    comorbilidades: toStringOrNull(body.comorbilidades),
    estadoPaciente: normalizarEstadoCaso(
      body.estadoPaciente,
      previo ? previo.estadoPaciente : "PENDIENTE",
    ),
    fechaDefuncion: toDate(body.fechaDefuncion),
    notas: toStringOrNull(body.notas),
  };
}

export const relacionesCaso = {
  ips: { select: { id: true, nombre: true, municipio: true } },
  brote: { select: { id: true, codigo: true, estado: true, microorganismo: true } },
} as const;
