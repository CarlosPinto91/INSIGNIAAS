import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, notFound, serverError } from "@/lib/iaas/api-helpers";
import { decodificarCabecera, registrarEvento, registrarIntentoFallido, responsableRegistrado, calcularDiff } from "@/lib/iaas/auditoria";

import { conCandado } from "@/lib/iaas/respaldo/candado";

// POST /api/reportes-emitidos/[id]/anular — anula la emisión CONSERVANDO el
// documento histórico, su estado y el fundamento de la anulación.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entrada = { entidad: "ReporteEmitido", registroId: id, tipoOperacion: "ANULACION_EMISION" as const, responsable: null as string | null, procedencia: "FORMULARIO" as const };
  try {
    const body = await req.json();
    const responsable = responsableRegistrado(body.responsable ?? decodificarCabecera(req.headers.get("x-responsable")));
    const motivo = typeof body.motivo === "string" ? body.motivo.trim() : "";
    entrada.responsable = responsable;
    if (!motivo) return bad("La anulación de una emisión exige un motivo explícito (fundamento)");

    const resultado = await conCandado(async () => {
      const existente = await db.reporteEmitido.findUnique({ where: { id } });
      if (!existente) return { error: notFound("Reporte emitido no encontrado") };
      if (existente.estado === "ANULADO") return { error: bad("El reporte ya está anulado") };

      const actualizado = await db.reporteEmitido.update({
        where: { id },
        data: { estado: "ANULADO", motivoAnulacion: motivo },
      });

      // Escritura coordinada: modificación + evento de auditoría en la misma transacción
      await db.$transaction(async (tx) => {
        await registrarEvento(tx, {
          entidad: "ReporteEmitido",
          registroId: id,
          registroEtiqueta: existente.titulo,
          broteCodigo: existente.broteCodigo,
          tipoOperacion: "ANULACION_EMISION",
          responsable,
          procedencia: "FORMULARIO",
          motivo,
          campos: calcularDiff({ estado: existente.estado }, { estado: "ANULADO" }),
        });
      });

      return { data: actualizado };
    });

    if ("error" in resultado) return resultado.error;
    return ok({ anulado: true, reporte: resultado.data, aviso: "El documento histórico se conserva con su estado y fundamento de anulación." });
  } catch (e) {
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}
