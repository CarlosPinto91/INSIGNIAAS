import { regenerarDocumento } from "@/app/api/export";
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
