// ============================================================================
// QUINTA REFORMA — Tipos del contrato de API para "Historial y respaldos"
// ============================================================================
// Espejo EXACTO de las respuestas de /api/meta, /api/auditoria, /api/respaldos*
// y /api/reportes-emitidos*. No se inventan campos: todo lo opcional llega como
// null desde el backend (Prisma serializa Date a ISO string en JSON).

// ---------- /api/auditoria ----------

/** Campo de un diff conservado en el evento: distingue null / "" / 0 / false */
export interface CampoDiff {
  campo: string;
  anterior: unknown;
  posterior: unknown;
  sensible: boolean;
}

export interface EventoAuditoria {
  id: string;
  operacionId: string;
  entidad: string;
  registroId: string | null;
  registroEtiqueta: string | null;
  broteId: string | null;
  broteCodigo: string | null;
  tipoOperacion: string;
  /** JSON serializado de CampoDiff[] (se parsea en cliente) */
  campos: string | null;
  motivo: string | null;
  responsable: string;
  procedencia: string;
  generacion: number;
  resultado: string;
  detalleError: string | null;
  createdAt: string;
}

export interface RespuestaAuditoria {
  eventos: EventoAuditoria[];
  total: number;
  pagina: number;
  porPagina: number;
  porTipo: Record<string, number>;
  soloLectura?: boolean;
}

// ---------- /api/meta ----------

export interface InfoDataset {
  datasetId: string | null;
  generacion: number;
  versiones: {
    aplicacion: string;
    esquema: number;
    formatoRespaldo: number;
  };
  integridad: string;
  lineaBaseRegistrada: boolean;
}

export interface InfoUltimoRespaldo {
  fecha: string;
  backupId: string | null;
  tamanoBytes: number | null;
  alcance: string | null;
  conteos: Record<string, number> | null;
  descargaIniciada: boolean;
}

export interface PuntoRecuperacion {
  puntoId: string;
  fecha: string | null;
  generacion: number | null;
  tamanoBytes: number | null;
  creadoPor: string | null;
}

export interface PreparacionInterrumpida {
  fecha: string;
  restauracionId: string | null;
  origen: string | null;
  responsable: string;
}

export interface RespuestaMeta {
  dataset: InfoDataset;
  ultimoRespaldo: InfoUltimoRespaldo | null;
  puntosRecuperacion: PuntoRecuperacion[];
  preparacionesInterrumpidas: PreparacionInterrumpida[];
}

// ---------- Validación de respaldos (/api/respaldos/validar) ----------

export interface ProblemaValidacion {
  codigo: string;
  mensaje: string;
  entidad?: string;
  registroId?: string;
}

export interface MigracionPlanificada {
  desde: number;
  hacia: number;
  descripcion: string;
}

export interface MetadatosValidacion {
  backupId?: string;
  datasetIdOrigen?: string;
  generacionOrigen?: number;
  fechaGeneracion?: string;
  formatoVersion?: number;
  esquemaVersion?: number;
  appVersionGeneradora?: string;
  descripcion?: string;
}

export interface ResultadoValidacion {
  valido: boolean;
  compatibilidad: "COMPATIBLE" | "MIGRABLE" | "INCOMPATIBLE";
  errores: ProblemaValidacion[];
  advertencias: ProblemaValidacion[];
  migraciones: MigracionPlanificada[];
  conteos: Record<string, number>;
  metadatos: MetadatosValidacion;
  archivos: { total: number; bytesTotales: number };
}

/** Efecto de una restauración sobre el conjunto activo (solo lectura).
 *  dejaranDeAparecer / mismoConjunto solo llegan en la validación de archivo. */
export interface EfectoRestauracion {
  tipoOperacion: string;
  conteosActuales: Record<string, number>;
  conteosRespaldo: Record<string, number>;
  dejaranDeAparecer?: {
    brotes: string[];
    casos: string[];
    reportesEmitidos: string[];
    ips: string[];
  };
  datasetIdActual?: string | null;
  datasetIdRespaldo?: string | null;
  mismoConjunto?: boolean;
}

export interface RespuestaValidarRespaldo {
  uploadId: string;
  nombreArchivo: string;
  tamanoBytes: number;
  checksumSha256: string;
  validacion: ResultadoValidacion;
  efecto: EfectoRestauracion;
  requiereConfirmacionExplicita: boolean;
}

/** Vista previa de un punto de recuperación (POST /api/respaldos/recuperar sin confirmar) */
export interface RespuestaVistaPreviaPunto {
  vistaPrevia: true;
  puntoId: string;
  tamanoBytes: number;
  validacion: ResultadoValidacion;
  efecto: EfectoRestauracion;
  requiereConfirmacionExplicita: boolean;
}

// ---------- Resultado de restaurar / recuperar ----------

export interface ResultadoRestauracion {
  restauracionId: string;
  puntoRecuperacionId: string;
  generacionNueva: number;
  generacionAnterior: number;
  conteos: Record<string, number>;
  validacion: ResultadoValidacion;
}

export interface RespuestaRestauracion {
  resultado: ResultadoRestauracion;
  aviso: string;
}

// ---------- POST /api/respaldos (generar) ----------

export interface RespuestaGenerarRespaldo {
  backupId: string;
  metadatos: MetadatosValidacion;
  conteos: Record<string, number>;
  tamanoBytes: number;
  urlDescarga: string;
  avisoCustodia: string;
}

// ---------- /api/reportes-emitidos ----------

export interface ReporteEmitidoItem {
  id: string;
  tipo: string;
  referenciaId: string | null;
  referenciaTipo: string | null;
  referenciaEtiqueta: string | null;
  broteCodigo: string | null;
  titulo: string;
  nombreArchivo: string;
  mimeType: string;
  tamanoBytes: number;
  checksumSha256: string;
  /** JSON serializado de la instantánea (universo, corte, indicadores, ...) */
  instantanea: string;
  version: number;
  rectificaAId: string | null;
  estado: string;
  motivoAnulacion: string | null;
  emitidoPor: string;
  generacion: number;
  createdAt: string;
}

export interface RespuestaReportesEmitidos {
  reportes: ReporteEmitidoItem[];
  nota: string;
}

export interface RespuestaRectificar {
  rectificado: boolean;
  versionNueva: number;
  versionOriginal: number;
  nuevaEmisionId: string;
  urlDescarga: string;
  aviso: string;
}
