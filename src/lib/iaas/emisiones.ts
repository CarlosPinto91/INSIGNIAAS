// ============================================================================
// QUINTA REFORMA — Emisiones archivadas (reportes emitidos + instantáneas)
// ============================================================================
// Cada emisión conserva: contenido aprobado, universo y clasificaciones
// utilizados, corte, versión y responsables, indicadores y advertencias,
// anexos y los BYTES del archivo generado. La eliminación, anulación o
// reclasificación posterior de un caso NO ejecuta eliminación en cascada
// sobre estas emisiones (modelo sin FK hacia registros activos).

import { db } from "@/lib/db";
import { sha256hex } from "@/lib/iaas/respaldo/formato";
import { registrarEvento, responsableRegistrado } from "@/lib/iaas/auditoria";
import { conCandado } from "@/lib/iaas/respaldo/candado";
import { APP_VERSION, ESQUEMA_DATOS_VERSION } from "@/lib/iaas/respaldo/constantes";

export type TipoEmision = "SITREP" | "CAPSULA" | "UDA" | "MATRIZ";

export interface ParamsEmision {
  tipo: TipoEmision;
  referenciaId: string;
  referenciaTipo: "Sitrep" | "Uda" | "Brote";
  referenciaEtiqueta: string;
  broteCodigo: string | null;
  titulo: string;
  nombreArchivo: string;
  mimeType: string;
  buffer: Buffer;
  /** universo, clasificaciones, corte, indicadores y advertencias utilizados */
  instantanea: Record<string, unknown>;
  responsable?: string | null;
  /** motivo registrado en el evento de auditoría EMISION (p. ej. regeneración operativa) */
  motivo?: string | null;
  /** versión explícita; si no se indica se calcula como (máxima existente + 1) */
  version?: number;
}

// ---------------------------------------------------------------------------
// CIERRE MVP — descarga operativa vs archivos históricos
// ---------------------------------------------------------------------------
/** Huella del conjunto de casos de un brote: detecta si la emisión activa quedó desactualizada. */
export interface HuellaConjunto {
  casosActivos: number;
  casosAnulados: number;
  ultimaModificacionCasos: string | null;
  broteUpdatedAt: string;
}

export async function calcularHuellaBrote(broteId: string): Promise<HuellaConjunto> {
  const brote = await db.brote.findUnique({
    where: { id: broteId },
    select: { updatedAt: true, casos: { select: { anulado: true, updatedAt: true } } },
  });
  if (!brote) {
    return { casosActivos: 0, casosAnulados: 0, ultimaModificacionCasos: null, broteUpdatedAt: new Date(0).toISOString() };
  }
  const activos = brote.casos.filter((c) => !c.anulado);
  const ultima = brote.casos.reduce<string | null>((max, c) => {
    const iso = c.updatedAt.toISOString();
    return !max || iso > max ? iso : max;
  }, null);
  return {
    casosActivos: activos.length,
    casosAnulados: brote.casos.length - activos.length,
    ultimaModificacionCasos: ultima,
    broteUpdatedAt: brote.updatedAt.toISOString(),
  };
}

/** Huella almacenada en la instantánea de una emisión (null si no existe). */
export function huellaDeEmision(reporte: { instantanea: string }): HuellaConjunto | null {
  try {
    const obj = JSON.parse(reporte.instantanea) as Record<string, unknown>;
    const h = obj.huellaConjunto as Record<string, unknown> | undefined;
    if (!h || typeof h !== "object") return null;
    return {
      casosActivos: Number(h.casosActivos ?? 0),
      casosAnulados: Number(h.casosAnulados ?? 0),
      ultimaModificacionCasos: typeof h.ultimaModificacionCasos === "string" ? h.ultimaModificacionCasos : null,
      broteUpdatedAt: typeof h.broteUpdatedAt === "string" ? h.broteUpdatedAt : "",
    };
  } catch {
    return null;
  }
}

/** ¿La emisión activa corresponde al estado actual del expediente? */
export function huellaCoincide(h1: HuellaConjunto, h2: HuellaConjunto): boolean {
  // Si la emisión se generó SIN huella (formato anterior), no se asume vigente:
  // se regenera y se archiva como nueva versión (la anterior se conserva).
  return (
    h1.casosActivos === h2.casosActivos &&
    h1.casosAnulados === h2.casosAnulados &&
    (h1.ultimaModificacionCasos ?? "") === (h2.ultimaModificacionCasos ?? "") &&
    (h1.broteUpdatedAt ?? "") === (h2.broteUpdatedAt ?? "")
  );
}

/**
 * Devuelve la emisión ACTIVA (EMITIDO) más reciente para una referencia.
 * Reutilizarla sirve exactamente los bytes conservados (no se regeneran).
 */
export async function obtenerEmisionActiva(tipo: TipoEmision, referenciaId: string) {
  return db.reporteEmitido.findFirst({
    where: { tipo, referenciaId, estado: "EMITIDO" },
    orderBy: [{ version: "desc" }, { createdAt: "desc" }],
  });
}

/**
 * Siguiente versión disponible para una referencia (máxima existente + 1).
 */
export async function siguienteVersionEmision(tipo: TipoEmision, referenciaId: string): Promise<number> {
  const ultima = await db.reporteEmitido.findFirst({
    where: { tipo, referenciaId },
    orderBy: [{ version: "desc" }, { createdAt: "desc" }],
    select: { version: true },
  });
  return (ultima?.version ?? 0) + 1;
}

/**
 * Archiva una nueva emisión con sus bytes e instantánea, dentro de una
 * transacción coordinada con su evento de auditoría EMISION.
 * La versión se calcula como (máxima existente + 1): las emisiones anteriores
 * se CONSERVAN íntegras; si había una EMITIDO activa pasa a RECTIFICADO
 * (nunca se sustituye en silencio un archivo histórico).
 */
export async function archivarEmision(params: ParamsEmision) {
  const responsable = responsableRegistrado(params.responsable);
  return conCandado(async () => {
    return db.$transaction(async (tx) => {
      const meta = await tx.metaDataset.findUnique({ where: { id: "dataset" } });
      const version = params.version ?? (await siguienteVersionEmisionTx(tx, params.tipo, params.referenciaId));
      // La emisión EMITIDO previa (si existe) queda marcada: una sola activa
      await tx.reporteEmitido.updateMany({
        where: { tipo: params.tipo, referenciaId: params.referenciaId, estado: "EMITIDO" },
        data: { estado: "RECTIFICADO" },
      });
      const emision = await tx.reporteEmitido.create({
        data: {
          tipo: params.tipo,
          referenciaId: params.referenciaId,
          referenciaTipo: params.referenciaTipo,
          referenciaEtiqueta: params.referenciaEtiqueta,
          broteCodigo: params.broteCodigo,
          titulo: params.titulo,
          nombreArchivo: params.nombreArchivo,
          mimeType: params.mimeType,
          tamanoBytes: params.buffer.length,
          contenidoB64: params.buffer.toString("base64"),
          checksumSha256: sha256hex(params.buffer),
          instantanea: JSON.stringify({
            ...params.instantanea,
            _meta: {
              appVersion: APP_VERSION,
              esquemaVersion: ESQUEMA_DATOS_VERSION,
              generacion: meta?.generacion ?? 1,
              emitidoPor: responsable,
              fechaEmision: new Date().toISOString(),
            },
          }),
          estado: "EMITIDO",
          emitidoPor: responsable,
          generacion: meta?.generacion ?? 1,
          version,
        },
      });
      await registrarEvento(tx, {
        entidad: "ReporteEmitido",
        registroId: emision.id,
        registroEtiqueta: emision.titulo,
        broteCodigo: emision.broteCodigo,
        tipoOperacion: "EMISION",
        motivo: params.motivo ?? null,
        responsable,
        procedencia: "FORMULARIO",
        campos: [
          { campo: "tipo", anterior: null, posterior: emision.tipo, sensible: false },
          { campo: "nombreArchivo", anterior: null, posterior: emision.nombreArchivo, sensible: false },
          { campo: "version", anterior: null, posterior: version, sensible: false },
          { campo: "tamanoBytes", anterior: null, posterior: emision.tamanoBytes, sensible: false },
          { campo: "checksumSha256", anterior: null, posterior: emision.checksumSha256, sensible: false },
          { campo: "referencia", anterior: null, posterior: `${emision.referenciaTipo}:${emision.referenciaId}`, sensible: false },
        ],
      });
      return emision;
    });
  });
}

/** Variante transaccional del cálculo de versión. */
async function siguienteVersionEmisionTx(
  tx: import("@prisma/client").Prisma.TransactionClient,
  tipo: TipoEmision,
  referenciaId: string,
): Promise<number> {
  const ultima = await tx.reporteEmitido.findFirst({
    where: { tipo, referenciaId },
    orderBy: [{ version: "desc" }, { createdAt: "desc" }],
    select: { version: true },
  });
  return (ultima?.version ?? 0) + 1;
}

/**
 * Crea una RECTIFICACIÓN: nueva versión vinculada al original; el original
 * pasa a estado RECTIFICADO (nunca se sustituyen sus archivos en silencio).
 */
export async function rectificarEmision(
  emisionOriginalId: string,
  params: Omit<ParamsEmision, "tipo" | "referenciaId" | "referenciaTipo" | "referenciaEtiqueta" | "broteCodigo"> & { motivo: string },
) {
  const responsable = responsableRegistrado(params.responsable);
  return conCandado(async () => {
    return db.$transaction(async (tx) => {
      const original = await tx.reporteEmitido.findUnique({ where: { id: emisionOriginalId } });
      if (!original) throw new Error("Reporte emitido no encontrado");
      if (original.estado === "ANULADO") throw new Error("No se puede rectificar un reporte anulado");
      const version = original.version + 1;
      const meta = await tx.metaDataset.findUnique({ where: { id: "dataset" } });

      // El original conserva sus bytes; cambia de estado con trazabilidad
      await tx.reporteEmitido.update({ where: { id: original.id }, data: { estado: "RECTIFICADO" } });

      const nueva = await tx.reporteEmitido.create({
        data: {
          tipo: original.tipo,
          referenciaId: original.referenciaId,
          referenciaTipo: original.referenciaTipo,
          referenciaEtiqueta: original.referenciaEtiqueta,
          broteCodigo: original.broteCodigo,
          titulo: params.titulo,
          nombreArchivo: params.nombreArchivo,
          mimeType: params.mimeType,
          tamanoBytes: params.buffer.length,
          contenidoB64: params.buffer.toString("base64"),
          checksumSha256: sha256hex(params.buffer),
          instantanea: JSON.stringify({
            ...params.instantanea,
            _meta: {
              appVersion: APP_VERSION,
              esquemaVersion: ESQUEMA_DATOS_VERSION,
              generacion: meta?.generacion ?? 1,
              emitidoPor: responsable,
              fechaEmision: new Date().toISOString(),
              rectificaA: { id: original.id, version: original.version, checksum: original.checksumSha256 },
            },
          }),
          estado: "EMITIDO",
          emitidoPor: responsable,
          generacion: meta?.generacion ?? 1,
          version,
          rectificaAId: original.id,
        },
      });

      await registrarEvento(tx, {
        entidad: "ReporteEmitido",
        registroId: nueva.id,
        registroEtiqueta: nueva.titulo,
        broteCodigo: nueva.broteCodigo,
        tipoOperacion: "RECTIFICACION",
        responsable,
        procedencia: "FORMULARIO",
        motivo: params.motivo,
        campos: [
          { campo: "rectificaAId", anterior: null, posterior: original.id, sensible: false },
          { campo: "versionOriginal", anterior: null, posterior: original.version, sensible: false },
          { campo: "versionNueva", anterior: null, posterior: version, sensible: false },
          { campo: "checksumOriginal", anterior: null, posterior: original.checksumSha256, sensible: false },
          { campo: "checksumNuevo", anterior: null, posterior: nueva.checksumSha256, sensible: false },
        ],
      });
      return { original, nueva };
    });
  });
}

/** Construye la respuesta HTTP con los bytes CONSERVADOS de una emisión */
export function respuestaEmision(reporte: { contenidoB64: string; mimeType: string; nombreArchivo: string; generacion: number; checksumSha256: string; estado: string }): Response {
  const bytes = Buffer.from(reporte.contenidoB64, "base64");
  const checksum = sha256hex(bytes);
  if (checksum !== reporte.checksumSha256) {
    return Response.json(
      { error: "El contenido almacenado de este reporte no coincide con su resumen: posible alteración. Se rechaza la descarga." },
      { status: 409 },
    );
  }
  const nombreSeguro = reporte.nombreArchivo.replace(/[^\w.\- ]+/g, "_");
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": reporte.mimeType,
      "Content-Disposition": `attachment; filename="${nombreSeguro}"; filename*=UTF-8''${encodeURIComponent(nombreSeguro)}`,
      "Content-Length": String(bytes.length),
      "X-Content-Type-Options": "nosniff",
      "X-VigIAAS-Origen": "instantanea-conservada",
      "X-VigIAAS-Generacion": String(reporte.generacion),
      "X-VigIAAS-Estado": reporte.estado,
    },
  });
}
