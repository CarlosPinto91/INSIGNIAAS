import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, notFound, serverError } from "@/lib/iaas/api-helpers";
import { rectificarEmision } from "@/lib/iaas/emisiones";
import { autorYMotivo, entradaFormulario, registrarIntentoFallido } from "@/lib/iaas/auditoria";

// POST /api/reportes-emitidos/[id]/rectificar — crea una NUEVA versión del
// reporte a partir de los datos actuales, vinculada al original (que conserva
// sus archivos y pasa a estado RECTIFICADO). Requiere motivo explícito.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entrada = entradaFormulario("ReporteEmitido", "RECTIFICACION", null, id);
  try {
    const body = await req.json();
    const { responsable, motivo } = autorYMotivo(req, body);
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
      aviso:
        "El original conserva sus archivos con estado RECTIFICADO; la nueva versión queda vinculada a él.",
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
async function regenerarDocumento(original: {
  tipo: string;
  referenciaId: string | null;
}): Promise<Generado | { error: ReturnType<typeof bad> }> {
  const refId = original.referenciaId ?? "";
  async function generar() {
    switch (original.tipo) {
      case "SITREP": {
        const { generarSitrepDoc } = await import("@/app/api/export/sitrep/[sitrepId]/route");
        return generarSitrepDoc(refId);
      }
      case "CAPSULA": {
        const { generarCapsulaDoc } = await import("@/app/api/export/capsula/[broteId]/route");
        return generarCapsulaDoc(refId);
      }
      case "UDA": {
        const { generarUdaDoc } = await import("@/app/api/export/uda/[udaId]/route");
        return generarUdaDoc(refId);
      }
    }
  }
  const documento = await generar();
  if (documento) {
    if ("error" in documento && documento.error) return { error: documento.error };
    const { titulo, nombreArchivo, mimeType, buffer, instantanea } = documento;
    return { titulo, nombreArchivo, mimeType, buffer, instantanea };
  }
  return {
    error: bad(
      `La rectificación automática no está disponible para el tipo '${original.tipo}'; genere una nueva emisión desde el expediente.`,
    ),
  };
}
