import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, notFound, serverError, toStringOrNull } from "@/lib/iaas/api-helpers";
import { registrarEvento, registrarIntentoFallido, contextoDePeticion, calcularDiff } from "@/lib/iaas/auditoria";
import { conCandado } from "@/lib/iaas/respaldo/candado";

// PUT /api/checklist/[id] - marcar componente de investigación (auditado)
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entrada = { entidad: "ChecklistItem", registroId: id, tipoOperacion: "ACTUALIZACION" as const, responsable: null as string | null, procedencia: "FORMULARIO" as const };
  try {
    const body = await req.json();
    const ctx = contextoDePeticion(req, body);
    entrada.responsable = ctx.responsable;
    const existente = await db.checklistItem.findUnique({ where: { id }, include: { brote: true } });
    if (!existente) return notFound("Componente no encontrado");

    const item = await conCandado(() =>
      db.$transaction(async (tx) => {
        const actualizado = await tx.checklistItem.update({
          where: { id },
          data: {
            completado: body.completado !== undefined ? Boolean(body.completado) : existente.completado,
            fechaCompletado: body.completado ? (existente.fechaCompletado ?? new Date()) : null,
            notas: body.notas !== undefined ? toStringOrNull(body.notas) : existente.notas,
          },
        });
        const diff = calcularDiff(
          existente as unknown as Record<string, unknown>,
          actualizado as unknown as Record<string, unknown>,
        );
        if (diff.length > 0) {
          await registrarEvento(tx, {
            entidad: "ChecklistItem",
            registroId: id,
            registroEtiqueta: `Componente ${existente.componente}`,
            broteId: existente.broteId,
            broteCodigo: existente.brote.codigo,
            tipoOperacion: "ACTUALIZACION",
            campos: diff,
            motivo: ctx.motivo,
            responsable: ctx.responsable,
            procedencia: "FORMULARIO",
          });
        }
        return actualizado;
      }),
    );
    return ok(item);
  } catch (e) {
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}
