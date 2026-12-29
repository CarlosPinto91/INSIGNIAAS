import { conTransaccion, actualizarRegistro, type RutaPorId } from "../../mutaciones";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, notFound, toStringOrNull } from "@/lib/iaas/api-helpers";
import { cambioFormulario, registrarEvento, calcularDiff } from "@/lib/iaas/auditoria";

// PUT /api/checklist/[id] - marcar componente de investigación (auditado)
export async function PUT(req: NextRequest, { params }: RutaPorId) {
  const { id } = await params;
  return actualizarRegistro(req, id, "ChecklistItem", async (body, ctx) => {
    const existente = await db.checklistItem.findUnique({
      where: { id },
      include: { brote: true },
    });
    if (!existente) return notFound("Componente no encontrado");

    const item = await conTransaccion(async (tx) => {
      const actualizado = await tx.checklistItem.update({
        where: { id },
        data: {
          completado:
            body.completado !== undefined ? Boolean(body.completado) : existente.completado,
          fechaCompletado: body.completado ? (existente.fechaCompletado ?? new Date()) : null,
          notas: body.notas !== undefined ? toStringOrNull(body.notas) : existente.notas,
        },
      });
      const diff = calcularDiff(existente, actualizado);
      if (diff.length > 0) {
        await registrarEvento(tx, {
          entidad: "ChecklistItem",
          registroId: id,
          registroEtiqueta: `Componente ${existente.componente}`,
          broteId: existente.broteId,
          broteCodigo: existente.brote.codigo,
          ...cambioFormulario(diff, ctx),
        });
      }
      return actualizado;
    });
    return ok(item);
  });
}
