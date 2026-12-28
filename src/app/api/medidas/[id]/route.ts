import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, notFound, bad, serverError, toDate, toStringOrNull } from "@/lib/iaas/api-helpers";
import { registrarEvento, registrarIntentoFallido, contextoDePeticion, calcularDiff } from "@/lib/iaas/auditoria";
import { conCandado } from "@/lib/iaas/respaldo/candado";

// PUT /api/medidas/[id] - actualizar medida con diff de auditoría
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entrada = { entidad: "MedidaControl", registroId: id, tipoOperacion: "ACTUALIZACION" as const, responsable: null as string | null, procedencia: "FORMULARIO" as const };
  try {
    const body = await req.json();
    const ctx = contextoDePeticion(req, body);
    entrada.responsable = ctx.responsable;
    const existente = await db.medidaControl.findUnique({ where: { id }, include: { brote: true } });
    if (!existente) return notFound("Medida no encontrada");

    const medida = await conCandado(() =>
      db.$transaction(async (tx) => {
        const actualizada = await tx.medidaControl.update({
          where: { id },
          data: {
            categoria: toStringOrNull(body.categoria) ?? existente.categoria,
            descripcion: toStringOrNull(body.descripcion) ?? existente.descripcion,
            responsable: toStringOrNull(body.responsable),
            fechaInicio: toDate(body.fechaInicio),
            fechaFin: toDate(body.fechaFin),
            estado: toStringOrNull(body.estado) ?? existente.estado,
            efectividad: toStringOrNull(body.efectividad),
            // Anexo 2 SITREP — apartado 2.C
            metodoVerificacion: toStringOrNull(body.metodoVerificacion),
            cumplido: body.cumplido === undefined || body.cumplido === null ? null : Boolean(body.cumplido),
          },
        });
        const diff = calcularDiff(
          existente as unknown as Record<string, unknown>,
          actualizada as unknown as Record<string, unknown>,
        );
        if (diff.length > 0) {
          await registrarEvento(tx, {
            entidad: "MedidaControl",
            registroId: id,
            registroEtiqueta: actualizada.descripcion.slice(0, 60),
            broteId: existente.broteId,
            broteCodigo: existente.brote.codigo,
            tipoOperacion: "ACTUALIZACION",
            campos: diff,
            motivo: ctx.motivo,
            responsable: ctx.responsable,
            procedencia: "FORMULARIO",
          });
        }
        return actualizada;
      }),
    );
    return ok(medida);
  } catch (e) {
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}

// DELETE /api/medidas/[id] - baja con motivo explícito
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entrada = { entidad: "MedidaControl", registroId: id, tipoOperacion: "BAJA_FISICA" as const, responsable: null as string | null, procedencia: "FORMULARIO" as const };
  try {
    const ctx = contextoDePeticion(req);
    entrada.responsable = ctx.responsable;
    if (!ctx.motivo) return bad("La baja de una medida de control exige un motivo explícito.");

    const existente = await db.medidaControl.findUnique({ where: { id }, include: { brote: true } });
    if (!existente) return notFound("Medida no encontrada");

    await conCandado(() =>
      db.$transaction(async (tx) => {
        await tx.medidaControl.delete({ where: { id } });
        await registrarEvento(tx, {
          entidad: "MedidaControl",
          registroId: id,
          registroEtiqueta: existente.descripcion.slice(0, 60),
          broteId: existente.broteId,
          broteCodigo: existente.brote.codigo,
          tipoOperacion: "BAJA_FISICA",
          motivo: ctx.motivo,
          responsable: ctx.responsable,
          procedencia: "FORMULARIO",
          campos: [{ campo: "descripcion", anterior: existente.descripcion, posterior: null, sensible: false }],
        });
      }),
    );
    return ok({ eliminado: true });
  } catch (e) {
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}
