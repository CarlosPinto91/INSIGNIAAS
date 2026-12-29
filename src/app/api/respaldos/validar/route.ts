import { NextRequest } from "next/server";
import { promises as fs } from "@/../sites/files";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { ok, bad, serverError } from "@/lib/iaas/api-helpers";
import { validarRespaldo } from "@/lib/iaas/respaldo/validar";
import { dirRespaldo, LIMITE_TAMANO_RESPALDO_BYTES } from "@/lib/iaas/respaldo/constantes";
import { sha256hex, type RespaldoV1 } from "@/lib/iaas/respaldo/formato";

// POST /api/respaldos/validar — valida un archivo de respaldo SIN modificar la base.
// Trata el archivo como entrada NO confiable. Deviene la vista previa completa.
export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData().catch(() => null);
    const file = formData?.get("archivo");
    if (!(file instanceof File)) return bad("Debe adjuntar el archivo de respaldo");
    if (file.size === 0) return bad("El archivo está vacío");
    if (file.size > LIMITE_TAMANO_RESPALDO_BYTES) {
      return bad(
        `El archivo excede el tamaño máximo soportado (${Math.floor(LIMITE_TAMANO_RESPALDO_BYTES / 1024 / 1024)} MB)`,
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const texto = buffer.toString("utf8");

    // Archivo corrupto / truncado / no JSON
    let objeto: unknown;
    try {
      objeto = JSON.parse(texto);
    } catch (e) {
      return bad(
        `El archivo no es un JSON legible (${e instanceof Error ? e.message.slice(0, 120) : "error de análisis"}). Puede estar truncado o corrupto. No se modificó ningún dato.`,
      );
    }

    // Validación estructural y semántica completa (función pura, sin escrituras)
    const validacion = validarRespaldo(objeto);

    // El archivo se conserva en un área de preparación con su checksum: la
    // confirmación posterior se aplicará EXACTAMENTE a este contenido.
    const uploadId = randomUUID();
    const checksum = sha256hex(buffer);
    const dirUploads = path.join(dirRespaldo(), "uploads");
    await fs.mkdir(dirUploads, { recursive: true });
    const tmp = path.join(dirUploads, `${uploadId}.tmp`);
    await fs.writeFile(tmp, buffer);
    await fs.rename(tmp, path.join(dirUploads, `${uploadId}.json`));

    // ---- Efecto sobre el conjunto actual (solo lectura) ----
    const respaldo = objeto as RespaldoV1;
    const [ipsActuales, brotesActuales, casosActuales, reportesActuales] = await Promise.all([
      db.ips.findMany({ select: { id: true, codigo: true, nombre: true } }),
      db.brote.findMany({ select: { id: true, codigo: true } }),
      db.caso.findMany({
        select: { id: true, numeroDocumento: true, sivigilaId: true, nombres: true },
      }),
      db.reporteEmitido.findMany({ select: { id: true, titulo: true } }),
    ]);

    const idsRespaldo = {
      ips: new Set(
        (respaldo.datos?.ips ?? []).map((r) => String((r as Record<string, unknown>).id)),
      ),
      brotes: new Set(
        (respaldo.datos?.brotes ?? []).map((r) => String((r as Record<string, unknown>).id)),
      ),
      casos: new Set(
        (respaldo.datos?.casos ?? []).map((r) => String((r as Record<string, unknown>).id)),
      ),
      reportes: new Set(
        (respaldo.datos?.reportesEmitidos ?? []).map((r) =>
          String((r as Record<string, unknown>).id),
        ),
      ),
    };

    const efecto = {
      tipoOperacion: "RESTAURACIÓN QUE REEMPLAZA EL CONJUNTO ACTIVO",
      conteosActuales: {
        ips: ipsActuales.length,
        brotes: brotesActuales.length,
        casos: casosActuales.length,
        reportesEmitidos: reportesActuales.length,
      },
      conteosRespaldo: validacion.conteos,
      // Registros que dejarían de aparecer en el conjunto activo
      dejaranDeAparecer: {
        brotes: brotesActuales.filter((b) => !idsRespaldo.brotes.has(b.id)).map((b) => b.codigo),
        casos: casosActuales
          .filter((c) => !idsRespaldo.casos.has(c.id))
          .map(
            (c) =>
              `${c.nombres}${c.numeroDocumento ? ` (${c.numeroDocumento})` : ""}${c.sivigilaId ? ` · Sistema de vigilancia ${c.sivigilaId}` : ""}`,
          ),
        reportesEmitidos: reportesActuales
          .filter((r) => !idsRespaldo.reportes.has(r.id))
          .map((r) => r.titulo),
        ips: ipsActuales
          .filter((i) => !idsRespaldo.ips.has(i.id))
          .map((i) => `${i.codigo} — ${i.nombre}`),
      },
      datasetIdActual:
        (await db.metaDataset.findUnique({ where: { id: "dataset" } }))?.datasetId ?? null,
      datasetIdRespaldo: validacion.metadatos.datasetIdOrigen ?? null,
      mismoConjunto:
        validacion.metadatos.datasetIdOrigen ===
        ((await db.metaDataset.findUnique({ where: { id: "dataset" } }))?.datasetId ?? null),
    };

    return ok({
      uploadId,
      nombreArchivo: file.name,
      tamanoBytes: file.size,
      checksumSha256: checksum,
      validacion,
      efecto,
      // Seleccionar, leer o previsualizar NO autoriza la restauración:
      // se exige una confirmación explícita sobre ESTE checksum.
      requiereConfirmacionExplicita: true,
    });
  } catch (e) {
    return serverError(e);
  }
}
