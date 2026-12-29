// ============================================================================
// QUINTA REFORMA — Formato de respaldo v1 (portable, versionado, verificable)
// ============================================================================
// Un respaldo completo NO depende de rutas locales ni de URLs blob: los
// archivos emitidos van incluidos como bytes en base64 con su resumen
// criptográfico SHA-256 (detección de alteraciones; NO es firma digital).

import { createHash, randomUUID } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { APP_VERSION, ESQUEMA_DATOS_VERSION, FORMATO_RESPALDO_VERSION } from "./constantes";

export interface MetadatosRespaldo {
  backupId: string;
  datasetIdOrigen: string;
  generacionOrigen: number;
  fechaGeneracion: string; // ISO 8601 con offset
  formatoVersion: number;
  esquemaVersion: number;
  appVersionGeneradora: string;
  descripcion: string;
}

export interface ArchivoRespaldo {
  id: string;
  nombreArchivo: string;
  mimeType: string;
  tamanoBytes: number;
  checksumSha256: string;
  contenidoB64: string;
}

export interface ManifiestoRespaldo {
  conteos: Record<string, number>;
  archivos: {
    id: string;
    nombreArchivo: string;
    mimeType: string;
    tamanoBytes: number;
    checksumSha256;
  }[];
  checksumGlobalSha256: string; // resumen del bloque `datos` (sin archivos)
}

/** Estructura del contenedor de respaldo v1 */
export interface RespaldoV1 {
  formato: { tipo: "vigiaas-respaldo"; version: number };
  metadatos: MetadatosRespaldo;
  manifiesto: ManifiestoRespaldo;
  datos: {
    metaDataset: {
      datasetId: string;
      generacion: number;
      esquemaVersion: number;
      appVersion: string;
      lineaBaseRegistrada: boolean;
    };
    ips: unknown[];
    brotes: unknown[];
    casos: unknown[];
    aislamientos?: unknown[]; // v2 del esquema: opcional para respaldos v1
    sitreps: unknown[];
    medidas: unknown[];
    checklist: unknown[];
    udas: unknown[];
    trazabilidades: unknown[];
    reportesEmitidos: unknown[];
    auditoria: unknown[];
  };
  archivos: ArchivoRespaldo[];
}

export function sha256hex(contenido: string | Buffer): string {
  return createHash("sha256").update(contenido).digest("hex");
}

/** Serializa fechas a ISO y excluye valores no serializables */
function serializarRegistro(registro: Record<string, unknown>): Record<string, unknown> {
  const salida: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(registro)) {
    if (v instanceof Date) salida[k] = v.toISOString();
    else if (v === undefined) salida[k] = null;
    else salida[k] = v;
  }
  return salida;
}

/**
 * Construye el objeto de respaldo v1 desde un estado CONSISTENTE:
 * todas las lecturas se hacen dentro de UNA transacción de lectura, de modo
 * que no se mezclen casos previos a una edición con reportes posteriores a ella.
 */
export async function construirRespaldo(
  db: PrismaClient,
  descripcion: string,
): Promise<RespaldoV1> {
  const meta = await db.metaDataset.findUnique({ where: { id: "dataset" } });
  const datasetId = meta?.datasetId ?? randomUUID();
  const generacion = meta?.generacion ?? 1;

  const respaldo: RespaldoV1 = {
    formato: { tipo: "vigiaas-respaldo", version: FORMATO_RESPALDO_VERSION },
    metadatos: {
      backupId: randomUUID(),
      datasetIdOrigen: datasetId,
      generacionOrigen: generacion,
      fechaGeneracion: new Date().toISOString(),
      formatoVersion: FORMATO_RESPALDO_VERSION,
      esquemaVersion: ESQUEMA_DATOS_VERSION,
      appVersionGeneradora: APP_VERSION,
      descripcion,
    },
    manifiesto: { conteos: {}, archivos: [], checksumGlobalSha256: "" },
    datos: {
      metaDataset: {
        datasetId,
        generacion,
        esquemaVersion: ESQUEMA_DATOS_VERSION,
        appVersion: APP_VERSION,
        lineaBaseRegistrada: meta?.lineaBaseRegistrada ?? false,
      },
      ips: [],
      brotes: [],
      casos: [],
      aislamientos: [],
      sitreps: [],
      medidas: [],
      checklist: [],
      udas: [],
      trazabilidades: [],
      reportesEmitidos: [],
      auditoria: [],
    },
    archivos: [],
  };

  // Transacción de LECTURA: instantánea consistente de todas las entidades.
  await db.$transaction(
    async (tx) => {
      respaldo.datos.ips = (await tx.ips.findMany()).map((r) =>
        serializarRegistro(r as unknown as Record<string, unknown>),
      );
      respaldo.datos.brotes = (await tx.brote.findMany()).map((r) =>
        serializarRegistro(r as unknown as Record<string, unknown>),
      );
      respaldo.datos.casos = (await tx.caso.findMany()).map((r) =>
        serializarRegistro(r as unknown as Record<string, unknown>),
      );
      respaldo.datos.aislamientos = (await tx.aislamiento.findMany()).map((r) =>
        serializarRegistro(r as unknown as Record<string, unknown>),
      );
      respaldo.datos.sitreps = (await tx.sitrep.findMany()).map((r) =>
        serializarRegistro(r as unknown as Record<string, unknown>),
      );
      respaldo.datos.medidas = (await tx.medidaControl.findMany()).map((r) =>
        serializarRegistro(r as unknown as Record<string, unknown>),
      );
      respaldo.datos.checklist = (await tx.checklistItem.findMany()).map((r) =>
        serializarRegistro(r as unknown as Record<string, unknown>),
      );
      respaldo.datos.udas = (await tx.uda.findMany()).map((r) =>
        serializarRegistro(r as unknown as Record<string, unknown>),
      );
      respaldo.datos.trazabilidades = (await tx.trazabilidad.findMany()).map((r) =>
        serializarRegistro(r as unknown as Record<string, unknown>),
      );
      respaldo.datos.reportesEmitidos = (await tx.reporteEmitido.findMany()).map((r) =>
        serializarRegistro(r as unknown as Record<string, unknown>),
      );
      respaldo.datos.auditoria = (await tx.eventoAuditoria.findMany()).map((r) =>
        serializarRegistro(r as unknown as Record<string, unknown>),
      );
    },
    { timeout: 120_000 },
  );

  // Archivos emitidos: bytes embebidos (portables y verificables)
  for (const registro of respaldo.datos.reportesEmitidos as Record<string, unknown>[]) {
    const contenidoB64 = typeof registro.contenidoB64 === "string" ? registro.contenidoB64 : "";
    const tamano = typeof registro.tamanoBytes === "number" ? registro.tamanoBytes : 0;
    const checksum = typeof registro.checksumSha256 === "string" ? registro.checksumSha256 : "";
    respaldo.archivos.push({
      id: String(registro.id),
      nombreArchivo: String(registro.nombreArchivo ?? "archivo"),
      mimeType: String(registro.mimeType ?? "application/octet-stream"),
      tamanoBytes: tamano,
      checksumSha256: checksum,
      contenidoB64,
    });
  }

  respaldo.manifiesto.conteos = {
    ips: respaldo.datos.ips.length,
    brotes: respaldo.datos.brotes.length,
    casos: respaldo.datos.casos.length,
    aislamientos: respaldo.datos.aislamientos?.length ?? 0,
    sitreps: respaldo.datos.sitreps.length,
    medidas: respaldo.datos.medidas.length,
    checklist: respaldo.datos.checklist.length,
    udas: respaldo.datos.udas.length,
    trazabilidades: respaldo.datos.trazabilidades.length,
    reportesEmitidos: respaldo.datos.reportesEmitidos.length,
    auditoria: respaldo.datos.auditoria.length,
    archivos: respaldo.archivos.length,
  };
  respaldo.manifiesto.archivos = respaldo.archivos.map(({ contenidoB64: _b64, ...resto }) => resto);
  respaldo.manifiesto.checksumGlobalSha256 = sha256hex(JSON.stringify(respaldo.datos));

  return respaldo;
}
