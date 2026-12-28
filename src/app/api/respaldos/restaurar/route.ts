import { NextRequest } from "next/server";
import { promises as fs } from "@/../sites/files";
import path from "node:path";
import { ok, bad, serverError } from "@/lib/iaas/api-helpers";
import { ejecutarRestauracion } from "@/lib/iaas/respaldo/restaurar";
import { validarRespaldo } from "@/lib/iaas/respaldo/validar";
import { dirRespaldo } from "@/lib/iaas/respaldo/constantes";
import type { RespaldoV1 } from "@/lib/iaas/respaldo/formato";
import { sha256hex } from "@/lib/iaas/respaldo/formato";
import { decodificarCabecera, responsableRegistrado, registrarIntentoFallido } from "@/lib/iaas/auditoria";


// POST /api/respaldos/restaurar — ejecuta la restauración ATÓMICA del archivo
// previamente validado. La confirmación se aplica EXACTAMENTE al contenido
// validado: si el archivo cambió, se rechaza y hay que volver a validarlo.
export async function POST(req: NextRequest) {
  const entrada = {
    entidad: "ConjuntoDatos",
    tipoOperacion: "RESTAURACION" as const,
    responsable: null as string | null,
    procedencia: "RESTAURACION" as const,
  };
  try {
    const body = await req.json();
    const uploadId = typeof body.uploadId === "string" ? body.uploadId : "";
    const checksumConfirmado = typeof body.checksumSha256 === "string" ? body.checksumSha256 : "";
    const responsable = responsableRegistrado(body.responsable ?? decodificarCabecera(req.headers.get("x-responsable")));
    const motivo = typeof body.motivo === "string" && body.motivo.trim() !== "" ? body.motivo.trim() : null;
    entrada.responsable = responsable;

    if (!/^[a-zA-Z0-9-]+$/.test(uploadId)) return bad("Identificador de archivo inválido");
    if (!checksumConfirmado) return bad("Falta el checksum confirmado del contenido validado");
    if (!motivo) return bad("La restauración del conjunto de datos exige un motivo explícito");

    const ruta = path.join(dirRespaldo(), "uploads", `${uploadId}.json`);
    let buffer: Buffer;
    try {
      buffer = await fs.readFile(ruta);
    } catch {
      return bad("El archivo validado ya no está disponible; vuelva a seleccionarlo y validarlo");
    }

    // La confirmación aplica exactamente al contenido validado
    const checksumActual = sha256hex(buffer);
    if (checksumActual !== checksumConfirmado) {
      return bad("El archivo cambió respecto al contenido validado. La restauración NO se ejecutó: valide nuevamente el archivo.", 409);
    }

    let objeto: RespaldoV1;
    try {
      objeto = JSON.parse(buffer.toString("utf8")) as RespaldoV1;
    } catch {
      return bad("El archivo ya no es legible como JSON");
    }

    // Re-validación inmediata antes de escribir
    const validacion = validarRespaldo(objeto);
    if (!validacion.valido) {
      return bad(`El respaldo no superó la re-validación: ${validacion.errores.slice(0, 3).map((e) => e.mensaje).join(" | ")}`, 409);
    }

    const resultado = await ejecutarRestauracion(objeto, {
      responsable,
      motivo,
      tipoOrigen: "RESTAURACION",
      origenEtiqueta: `archivo-subido:${uploadId} (${validacion.metadatos.backupId ?? "sin id"})`,
      checksumOrigen: checksumActual,
    });

    // El archivo validado se consume tras usarse (una sola confirmación por validación)
    await fs.rm(ruta, { force: true }).catch(() => undefined);

    return ok({
      resultado,
      aviso: "El conjunto activo fue REEMPLAZADO por el contenido del respaldo. El estado anterior quedó como punto de recuperación.",
    });
  } catch (e) {
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}
