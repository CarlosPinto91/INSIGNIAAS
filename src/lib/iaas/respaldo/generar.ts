// ============================================================================
// QUINTA REFORMA — Generación de respaldos completos
// ============================================================================
// Genera el respaldo desde un estado consistente (transacción de lectura),
// lo escribe en disco con escritura atómica y lo registra en el journal.
// Exportar un respaldo NO cambia estados clínicos, NO aprueba reportes y
// NO registra envíos.

import { promises as fs } from "@/../sites/files";
import path from "node:path";
import { db } from "@/lib/db";
import { construirRespaldo, sha256hex, type RespaldoV1 } from "./formato";
import { dirRespaldo } from "./constantes";
import { anotar } from "./journal";
import { asegurarDataset, asegurarLineaBase } from "@/lib/iaas/auditoria";

export interface ResultadoGeneracion {
  backupId: string;
  ruta: string;
  tamanoBytes: number;
  checksumSha256: string;
  metadatos: RespaldoV1["metadatos"];
  conteos: Record<string, number>;
}

/** Genera y persiste un respaldo completo del conjunto de datos activo */
export async function generarRespaldo(
  descripcion: string,
  responsable: string,
): Promise<ResultadoGeneracion> {
  await asegurarDataset(db);
  await asegurarLineaBase(); // el respaldo debe incluir la línea base si faltaba

  const respaldo = await construirRespaldo(db, descripcion);
  const texto = JSON.stringify(respaldo, null, 2);
  const buffer = Buffer.from(texto, "utf8");

  const dir = path.join(dirRespaldo(), "backups");
  await fs.mkdir(dir, { recursive: true });
  const ruta = path.join(dir, `${respaldo.metadatos.backupId}.json`);
  const tmp = `${ruta}.${process.pid}.tmp`;
  await fs.writeFile(tmp, buffer);
  await fs.rename(tmp, ruta); // activación atómica del archivo

  const checksum = sha256hex(buffer);
  await anotar(
    "RESPALDO_GENERADO",
    {
      backupId: respaldo.metadatos.backupId,
      ruta: path.basename(ruta),
      tamanoBytes: buffer.length,
      checksumSha256: checksum,
      conteos: respaldo.manifiesto.conteos,
      datasetId: respaldo.metadatos.datasetIdOrigen,
      generacionOrigen: respaldo.metadatos.generacionOrigen,
      alcance: "completo (entidades + reportes emitidos con archivos + auditoría)",
    },
    responsable,
  );

  return {
    backupId: respaldo.metadatos.backupId,
    ruta,
    tamanoBytes: buffer.length,
    checksumSha256: checksum,
    metadatos: respaldo.metadatos,
    conteos: respaldo.manifiesto.conteos,
  };
}

/** Lee un respaldo previamente generado (por backupId) */
export async function leerRespaldoGenerado(
  backupId: string,
): Promise<{ objeto: RespaldoV1; buffer: Buffer } | null> {
  const ruta = path.join(dirRespaldo(), "backups", `${backupId}.json`);
  try {
    const buffer = await fs.readFile(ruta);
    return { objeto: JSON.parse(buffer.toString("utf8")) as RespaldoV1, buffer };
  } catch {
    return null;
  }
}
