import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, notFound, bad, serverError, toDate, toStringOrNull } from "@/lib/iaas/api-helpers";
import { registrarEvento, registrarIntentoFallido, contextoDePeticion, calcularDiff } from "@/lib/iaas/auditoria";
import { conCandado } from "@/lib/iaas/respaldo/candado";

// PUT /api/trazabilidades/[id] - actualizar con diff de auditoría
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entrada = { entidad: "Trazabilidad", registroId: id, tipoOperacion: "ACTUALIZACION" as const, responsable: null as string | null, procedencia: "FORMULARIO" as const };
  try {
    const body = await req.json();
    const ctx = contextoDePeticion(req, body);
    entrada.responsable = ctx.responsable;
    const existente = await db.trazabilidad.findUnique({ where: { id }, include: { brote: true } });
    if (!existente) return notFound("Registro de trazabilidad no encontrado");

    const t = await conCandado(() =>
      db.$transaction(async (tx) => {
        const actualizada = await tx.trazabilidad.update({
          where: { id },
          data: {
            tipo: toStringOrNull(body.tipo) ?? existente.tipo,
            nombre: toStringOrNull(body.nombre) ?? existente.nombre,
            lote: toStringOrNull(body.lote),
            marcaFabricante: toStringOrNull(body.marcaFabricante),
            fechaVencimiento: toDate(body.fechaVencimiento),
            proveedor: toStringOrNull(body.proveedor),
            casosReciben: toStringOrNull(body.casosReciben),
            observaciones: toStringOrNull(body.observaciones),
          },
        });
        const diff = calcularDiff(
          existente as unknown as Record<string, unknown>,
          actualizada as unknown as Record<string, unknown>,
        );
        if (diff.length > 0) {
          await registrarEvento(tx, {
            entidad: "Trazabilidad",
            registroId: id,
            registroEtiqueta: actualizada.nombre,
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
    return ok(t);
  } catch (e) {
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}

// DELETE /api/trazabilidades/[id] - baja con motivo
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entrada = { entidad: "Trazabilidad", registroId: id, tipoOperacion: "BAJA_FISICA" as const, responsable: null as string | null, procedencia: "FORMULARIO" as const };
  try {
    const ctx = contextoDePeticion(req);
    entrada.responsable = ctx.responsable;
    if (!ctx.motivo) return bad("La baja de un registro de trazabilidad exige un motivo explícito.");

    const existente = await db.trazabilidad.findUnique({ where: { id }, include: { brote: true } });
    if (!existente) return notFound("Registro de trazabilidad no encontrado");

    await conCandado(() =>
      db.$transaction(async (tx) => {
        await tx.trazabilidad.delete({ where: { id } });
        await registrarEvento(tx, {
          entidad: "Trazabilidad",
          registroId: id,
          registroEtiqueta: existente.nombre,
          broteId: existente.broteId,
          broteCodigo: existente.brote.codigo,
          tipoOperacion: "BAJA_FISICA",
          motivo: ctx.motivo,
          responsable: ctx.responsable,
          procedencia: "FORMULARIO",
          campos: [{ campo: "nombre", anterior: existente.nombre, posterior: null, sensible: false }],
        });
      }),
    );
    return ok({ eliminado: true });
  } catch (e) {
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}
