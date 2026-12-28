// Tipos y helpers compartidos del módulo de brotes (frontend)
// Los contratos corresponden a las API de /api/brotes, /api/casos, /api/sitreps,
// /api/medidas, /api/checklist, /api/udas y /api/trazabilidades.

export interface IpsLista {
  id: string;
  codigo: string;
  nombre: string;
  municipio: string;
  departamento: string;
  nivel: string;
  caracter: string;
  tieneUci: boolean;
  activo: boolean;
}

export interface IndicadoresBrote {
  infectados: number;
  colonizados: number;
  totalCasos: number;
  expuestos: number | null;
  fallecidos: number;
  muertesAsociadas: number;
  muertesAtribuibles: number;
  tasaAtaque: number | null;
  mortalidad: number | null;
  letalidadAtribuible: number | null;
}

export interface PuntoCurvaEpidemica {
  fecha: string;
  etiqueta: string;
  infectados: number;
  colonizados: number;
}

/** Brote tal como lo devuelve GET /api/brotes (listado) */
export interface BroteLista {
  id: string;
  codigo: string;
  estado: string;
  ips: { id: string; nombre: string; municipio: string };
  fechaIdentificacion: string | null;
  fechaNotificacion: string | null;
  fechaInicio: string | null;
  fechaUltimoCaso: string | null;
  fechaCierre: string | null;
  servicioPrincipal: string | null;
  microorganismo: string | null;
  tipoMicroorganismo: string | null;
  perfilResistencia: string | null;
  tipoBrote: string | null;
  grupoPoblacional: string | null;
  esPseudobrote: boolean;
  hipotesisEstado: string | null;
  /** Baja lógica (QUINTA REFORMA): solo presente al pedir mostrarAnulados */
  anulado?: boolean;
  motivoAnulacion?: string | null;
  createdAt: string;
  indicadores: IndicadoresBrote;
  fechaElegibleCierre: string | null;
  totalSitreps: number;
  sitrepsGenerados: string[];
  checklistCompletados: number;
  checklistTotal: number;
  curvaEpidemica: PuntoCurvaEpidemica[];
}

export interface Uda {
  id: string;
  casoId: string;
  broteId: string;
  clasificacion: string;
  cuadroClinico: string | null;
  fechaProbableExposicion: string | null;
  aislamientos: string | null;
  antibiograma: string | null;
  antibioticosDetalle: string | null;
  antibioticoInicio: string | null;
  antibioticoFin: string | null;
  envioAislamientoIns: boolean;
  causasDefuncion: string | null;
  analisis: string | null;
  fechaEnvio: string | null;
  createdAt: string;
  updatedAt: string;
  caso?: { nombres: string; apellidos: string | null; numeroDocumento: string | null };
}

export interface CasoBrote {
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
  createdAt: string;
  updatedAt: string;
  uda?: Uda | null;
  ips?: { id: string; nombre: string; municipio: string } | null;
  brote?: { id: string; codigo: string; estado: string; microorganismo: string | null } | null;
}

export interface Sitrep {
  id: string;
  broteId: string;
  tipo: string;
  fechaGenerado: string;
  fechaEnvio: string | null;
  enviado: boolean;
  destinatario: string;
  contenido: string | null;
  notas: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Medida {
  id: string;
  broteId: string;
  categoria: string;
  descripcion: string;
  responsable: string | null;
  fechaInicio: string | null;
  fechaFin: string | null;
  estado: string;
  efectividad: string | null;
  /** Anexo 2 SITREP — apartado 2.C */
  metodoVerificacion: string | null;
  cumplido: boolean | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChecklistItem {
  id: string;
  broteId: string;
  componente: number;
  completado: boolean;
  fechaCompletado: string | null;
  notas: string | null;
}

export interface Trazabilidad {
  id: string;
  broteId: string;
  tipo: string;
  nombre: string;
  lote: string | null;
  marcaFabricante: string | null;
  fechaVencimiento: string | null;
  proveedor: string | null;
  casosReciben: string | null;
  observaciones: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Brote completo: GET /api/brotes/[id] */
export interface BroteDetalle {
  id: string;
  codigo: string;
  ipsId: string;
  estado: string;
  fechaIdentificacion: string | null;
  fechaNotificacion: string | null;
  fechaInicio: string | null;
  fechaUltimoCaso: string | null;
  fechaCierre: string | null;
  servicioPrincipal: string | null;
  serviciosAfectados: string | null;
  microorganismo: string | null;
  tipoMicroorganismo: string | null;
  perfilResistencia: string | null;
  tipoMuestra: string | null;
  tipoBrote: string | null;
  criterioConfirmacion: string | null;
  esPseudobrote: boolean;
  grupoPoblacional: string | null;
  numeroExpuestos: number | null;
  definicionCaso: string | null;
  hipotesis: string | null;
  hipotesisEstado: string | null;
  notas: string | null;
  createdAt: string;
  updatedAt: string;
  ips: IpsLista;
  casos: CasoBrote[];
  sitreps: Sitrep[];
  medidas: Medida[];
  checklist: ChecklistItem[];
  udas: Uda[];
  trazabilidades: Trazabilidad[];
  serviciosAfectadosArr: string[];
  indicadores: IndicadoresBrote;
  curvaEpidemica: PuntoCurvaEpidemica[];
  fechaElegibleCierre: string | null;
  notificacionOportuna: boolean | null;
}

// ---------- Helpers de formulario ----------

/** Valor "vacío" para Select opcionales (Radix no admite value="") */
export const SIN_VALOR = "none";

/** Fecha ISO o dd/mm/yyyy -> valor para <Input type="date"> (yyyy-mm-dd) */
export function fechaInput(d?: string | null): string {
  if (!d) return "";
  const iso = new Date(d);
  if (isNaN(iso.getTime())) return "";
  return iso.toISOString().slice(0, 10);
}

/** fetch JSON con manejo de errores de la API ({ error: string }) */
export async function apiJson<T>(url: string, method: "POST" | "PUT" | "DELETE", body?: unknown): Promise<T> {
  const r = await fetch(url, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data: unknown = null;
  try {
    data = await r.json();
  } catch {
    data = null;
  }
  if (!r.ok) {
    const msg = (data as { error?: string } | null)?.error ?? `Error ${r.status} en la solicitud`;
    throw new Error(msg);
  }
  return data as T;
}

/** GET JSON con manejo de errores de la API */
export async function apiGet<T>(url: string): Promise<T> {
  const r = await fetch(url);
  let data: unknown = null;
  try {
    data = await r.json();
  } catch {
    data = null;
  }
  if (!r.ok) {
    const msg = (data as { error?: string } | null)?.error ?? `Error ${r.status} en la solicitud`;
    throw new Error(msg);
  }
  return data as T;
}

/** Compara una fecha ISO con el día de hoy (por día calendario) */
export function esHoyOFuturo(d?: string | null): boolean {
  if (!d) return false;
  const fecha = new Date(d);
  fecha.setHours(0, 0, 0, 0);
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  return fecha <= hoy;
}

/** Días entre dos fechas ISO (b - a), redondeado */
export function diasEntreFechas(a: string, b: string): number {
  return Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000);
}
