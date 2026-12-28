// Tipos y helpers compartidos del módulo de casos / importador / IPS
import { TIPOS_DOCUMENTO } from "@/lib/iaas/constants";

// Etiqueta corta de la evaluación INS: definida junto al motor de reglas y
// re-exportada aquí para mantener las importaciones existentes del módulo.
export { etiquetaInsCorta } from "@/lib/iaas/remision-ins";

// ---------- Modelos (respuestas de la API) ----------

export interface IpsRef {
  id: string;
  nombre: string;
  municipio: string | null;
}

export interface BroteRef {
  id: string;
  codigo: string;
  estado: string;
  microorganismo: string | null;
}

/** Caso con relaciones mínimas (GET /api/casos) */
export interface CasoBase {
  id: string;
  broteId: string | null;
  ipsId: string | null;
  sivigilaId: string | null;
  semanaEpidemiologica: number | null;
  fuente: string;
  nombres: string;
  apellidos: string | null;
  tipoDocumento: string | null;
  numeroDocumento: string | null;
  fechaNacimiento: string | null;
  edad: number | null;
  unidadEdad: string | null;
  sexo: string | null;
  grupoPoblacional: string | null;
  municipioResidencia: string | null;
  servicioDiagnostico: string | null;
  servicio48h: string | null;
  fechaIngresoIps: string | null;
  fechaIngresoServicio: string | null;
  diagnosticoBase: string | null;
  fechaInicioSintomas: string | null;
  fechaTomaMuestra: string | null;
  microorganismo: string | null;
  tipoMuestra: string | null;
  diagnosticoIaas: string | null;
  tipoClasificacion: string;
  clasificacionIaas: string | null;
  esCasoIndice: boolean;
  esCasoPrimario: boolean;
  perfilResistencia: string | null;
  procedimientosInvasivos: string | null;
  dispositivos: string | null;
  medicamentosComunes: string | null;
  antibioticos: string | null;
  comorbilidades: string | null;
  estadoPaciente: string;
  fechaDefuncion: string | null;
  notas: string | null;
  /** Baja lógica (QUINTA REFORMA): solo presente al pedir mostrarAnulados */
  anulado?: boolean;
  motivoAnulacion?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CasoListItem extends CasoBase {
  ips: IpsRef | null;
  brote: BroteRef | null;
  /** Aislamientos ligeros (GET /api/casos): solo id, estadoEvaluacion y microorganismo */
  aislamientos?: { id: string; estadoEvaluacion: string; microorganismo: string }[];
}

export interface IpsItem {
  id: string;
  codigo: string;
  nombre: string;
  municipio: string;
  departamento: string;
  nivel: string;
  caracter: string;
  tieneUci: boolean;
  activo: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: { brotes: number; casos: number };
}

/** Unidad de Análisis de muerte (Anexo 4) — incluida en GET /api/casos/[id] */
export interface UdaRef {
  id: string;
  casoId: string;
  broteId: string;
  clasificacion: string;
  analisis: string | null;
  fechaEnvio: string | null;
}

/** Caso completo (GET /api/casos/[id]) */
export interface CasoDetalle extends CasoBase {
  ips: IpsItem | null;
  brote: (BroteRef & { ips?: { nombre: string } | null }) | null;
  uda: UdaRef | null;
  /** Aislamientos microbiológicos con su evaluación de remisión al INS (opcional por compatibilidad) */
  aislamientos?: AislamientoCaso[];
}

// ---------- Aislamientos microbiológicos (remisión al INS) ----------

/** Resultado de susceptibilidad S/I/R tal como lo reporta el laboratorio (sin conversor CIM→categoría) */
export interface SusceptibilidadAislamiento {
  antibiotico: string;
  resultado: "S" | "I" | "R";
  cim?: string;
}

/** Prueba documentada (molecular, inmunocromatografía o fenotípica) */
export interface PruebaAislamiento {
  prueba: string;
  resultado: "POSITIVO" | "NEGATIVO";
  detalle?: string;
}

/** Regla de los flujogramas 6/7/8 del INS que se activó con la evidencia registrada */
export interface ReglaRemisionIns {
  reglaId: string;
  flujograma: "6" | "7" | "8";
  descripcion: string;
  evidencia: string;
}

/** Motivo manual de remisión por investigación de brote (distinto de los criterios de resistencia) */
export interface RemisionPorBrote {
  motivo: string;
  evidencia?: string;
  fuente?: string;
}

/** Registro del envío físico del aislamiento (separado de la evaluación técnica) */
export interface RegistroEnvioAislamiento {
  fecha?: string;
  responsable?: string;
  destino?: string;
  notas?: string;
}

/** Aislamiento con la evaluación determinista versionada (contrato de /api/aislamientos) */
export interface AislamientoCaso {
  id: string;
  casoId: string;
  microorganismo: string;
  metodoIdentificacion: string | null;
  tipoMuestra: string | null;
  fechaTomaMuestra: string | null;
  servicio: string | null;
  numeroAislamiento: string | null;
  susceptibilidad: SusceptibilidadAislamiento[];
  pruebasDocumentadas: PruebaAislamiento[];
  mecanismoResistencia: string | null;
  estadoEvaluacion: string;
  estadoEvaluacionEtiqueta: string;
  reglasActivadas: ReglaRemisionIns[];
  requisitosPendientes: string[];
  advertencias: string[];
  versionReglas: string | null;
  evaluadoEn: string | null;
  evaluadoPor: string | null;
  remisionPorBrote: RemisionPorBrote | null;
  registroEnvio: RegistroEnvioAislamiento | null;
  notas: string | null;
  createdAt: string;
}

/** Orden de gravedad de las etiquetas de remisión INS (menor = más relevante) */
const ORDEN_ETIQUETA_INS: Record<string, number> = {
  POSIBLE_REMISION: 0,
  EVALUACION_INCOMPLETA: 1,
  FUERA_ALCANCE: 2,
  SIN_CRITERIO: 3,
};

/** La peor etiqueta de remisión INS de los aislamientos (null si el caso no tiene aislamientos) */
export function etiquetaPeorEstado(
  aislamientos: { estadoEvaluacion: string }[] | null | undefined,
): string | null {
  if (!aislamientos || aislamientos.length === 0) return null;
  let peor: string | null = null;
  for (const a of aislamientos) {
    const orden = ORDEN_ETIQUETA_INS[a.estadoEvaluacion];
    if (orden === undefined) continue;
    if (peor === null || orden < ORDEN_ETIQUETA_INS[peor]) peor = a.estadoEvaluacion;
  }
  return peor;
}

/** Versión corta de la etiqueta: ver etiquetaInsCorta en lib/iaas/remision-ins (re-exportada arriba). */

// ---------- Helpers de etiquetas ----------

export function labelTipoDocumento(v?: string | null): string {
  return TIPOS_DOCUMENTO.find((t) => t.value === v)?.label ?? v ?? "";
}

export function labelSexo(v?: string | null): string {
  if (v === "M") return "Masculino";
  if (v === "F") return "Femenino";
  return "";
}

export function labelUnidadEdad(v?: string | null): string {
  if (v === "ANIOS") return "Años";
  if (v === "MESES") return "Meses";
  if (v === "DIAS") return "Días";
  return "";
}

export function labelClasificacionIaas(v?: string | null): string {
  if (v === "PRIMARIA") return "Primaria";
  if (v === "REINCIDENTE") return "Reincidente";
  return "";
}

export function labelEstadoPaciente(v?: string | null): string {
  if (v === "HOSPITALIZADO") return "Hospitalizado";
  if (v === "EGRESADO") return "Egresado";
  if (v === "FALLECIDO") return "Fallecido";
  return "";
}

export function labelNivelIps(v?: string | null): string {
  if (v === "NIVEL_1") return "Nivel 1";
  if (v === "NIVEL_2") return "Nivel 2";
  if (v === "NIVEL_3") return "Nivel 3";
  return "";
}

export function labelCaracterIps(v?: string | null): string {
  if (v === "PUBLICO") return "Público";
  if (v === "PRIVADO") return "Privado";
  if (v === "MIXTO") return "Mixto";
  return "";
}

export function labelUdaClasificacion(v?: string | null): string {
  if (v === "ATRIBUIBLE") return "Muerte asociada — atribuible a la IAAS";
  if (v === "NO_ATRIBUIBLE") return "Muerte asociada — no atribuible";
  if (v === "NO_ASOCIADA") return "Muerte no asociada al brote";
  return v ?? "";
}

// ---------- Helpers de presentación ----------

/** ISO / Date -> "yyyy-mm-dd" para <Input type="date"> */
export function toInputFecha(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function nombrePaciente(c: { nombres: string; apellidos?: string | null }): string {
  return [c.nombres, c.apellidos].filter(Boolean).join(" ").trim();
}

export function edadTexto(c: { edad: number | null; unidadEdad: string | null }): string {
  if (c.edad === null || c.edad === undefined) return "";
  const unidad = c.unidadEdad === "MESES" ? "m" : c.unidadEdad === "DIAS" ? "d" : "a";
  return `${c.edad} ${unidad}`;
}

export function documentoTexto(c: { tipoDocumento: string | null; numeroDocumento: string | null }): string {
  const abrev = c.tipoDocumento ? c.tipoDocumento : "S/D";
  return c.numeroDocumento ? `${abrev} ${c.numeroDocumento}` : "";
}
