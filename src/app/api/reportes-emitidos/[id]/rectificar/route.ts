import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, notFound, serverError } from "@/lib/iaas/api-helpers";
import { rectificarEmision } from "@/lib/iaas/emisiones";
import { decodificarCabecera, responsableRegistrado, registrarIntentoFallido } from "@/lib/iaas/auditoria";


// POST /api/reportes-emitidos/[id]/rectificar — crea una NUEVA versión del
// reporte a partir de los datos actuales, vinculada al original (que conserva
// sus archivos y pasa a estado RECTIFICADO). Requiere motivo explícito.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entrada = { entidad: "ReporteEmitido", registroId: id, tipoOperacion: "RECTIFICACION" as const, responsable: null as string | null, procedencia: "FORMULARIO" as const };
  try {
    const body = await req.json();
    const responsable = responsableRegistrado(body.responsable ?? decodificarCabecera(req.headers.get("x-responsable")));
    const motivo = typeof body.motivo === "string" ? body.motivo.trim() : "";
    entrada.responsable = responsable;
    if (!motivo) return bad("La rectificación de una emisión exige un motivo explícito");

    const original = await db.reporteEmitido.findUnique({ where: { id } });
    if (!original) return notFound("Reporte emitido no encontrado");
    if (original.estado === "ANULADO") return bad("No se puede rectificar un reporte anulado");

    // Regenerar el documento desde los datos actuales según el tipo
    const generado = await regenerarDocumento(original);
    if ("error" in generado) return generado.error;

    const { original: orig, nueva } = await rectificarEmision(id, {
      ...generado,
      motivo,
      responsable,
    });

    return ok({
      rectificado: true,
      versionNueva: nueva.version,
      versionOriginal: orig.version,
      nuevaEmisionId: nueva.id,
      urlDescarga: `/api/reportes-emitidos/${nueva.id}/descargar`,
      aviso: "El original conserva sus archivos con estado RECTIFICADO; la nueva versión queda vinculada a él.",
    });
  } catch (e) {
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}

type Generado = {
  titulo: string;
  nombreArchivo: string;
  mimeType: string;
  buffer: Buffer;
  instantanea: Record<string, unknown>;
};

/** Regenera el documento de la emisión desde los datos actuales */
async function regenerarDocumento(original: { tipo: string; referenciaId: string | null }): Promise<Generado | { error: ReturnType<typeof bad> }> {
  const refId = original.referenciaId ?? "";
  if (original.tipo === "SITREP") {
    const { generarSitrepDoc } = await import("@/app/api/export/sitrep/[sitrepId]/route");
    const r = await generarSitrepDoc(refId);
    if ("error" in r && r.error) return { error: r.error };
    return { titulo: r.titulo, nombreArchivo: r.nombreArchivo, mimeType: r.mimeType, buffer: r.buffer, instantanea: r.instantanea };
  }
  if (original.tipo === "CAPSULA") {
    const { generarCapsulaDoc } = await import("@/app/api/export/capsula/[broteId]/route");
    const r = await generarCapsulaDoc(refId);
    if ("error" in r && r.error) return { error: r.error };
    return { titulo: r.titulo, nombreArchivo: r.nombreArchivo, mimeType: r.mimeType, buffer: r.buffer, instantanea: r.instantanea };
  }
  if (original.tipo === "UDA") {
    const { generarUdaDoc } = await import("@/app/api/export/uda/[udaId]/route");
    const r = await generarUdaDoc(refId);
    if ("error" in r && r.error) return { error: r.error };
    return { titulo: r.titulo, nombreArchivo: r.nombreArchivo, mimeType: r.mimeType, buffer: r.buffer, instantanea: r.instantanea };
  }
  return { error: bad(`La rectificación automática no está disponible para el tipo '${original.tipo}'; genere una nueva emisión desde el expediente.`) };
}
