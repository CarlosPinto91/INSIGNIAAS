import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, notFound, bad, toStringOrNull } from "@/lib/iaas/api-helpers";
import {
  conTransaccion,
  actualizarRegistro,
  darDeBaja,
  type RutaPorId,
  cambioFormulario,
  registrarEvento,
  calcularDiff,
} from "../../mutaciones";
import { camposTrazabilidad } from "../campos";

// PUT /api/trazabilidades/[id] - actualizar con diff de auditoría
export async function PUT(req: NextRequest, { params }: RutaPorId) {
  const { id } = await params;
  return actualizarRegistro(req, id, "Trazabilidad", async (body, ctx) => {
    const existente = await db.trazabilidad.findUnique({ where: { id }, include: { brote: true } });
    if (!existente) return notFound("Registro de trazabilidad no encontrado");

    const t = await conTransaccion(async (tx) => {
      const actualizada = await tx.trazabilidad.update({
        where: { id },
        data: {
          tipo: toStringOrNull(body.tipo) ?? existente.tipo,
          nombre: toStringOrNull(body.nombre) ?? existente.nombre,
          ...camposTrazabilidad(body),
        },
      });
      const diff = calcularDiff(existente, actualizada);
      if (diff.length > 0) {
        await registrarEvento(tx, {
          entidad: "Trazabilidad",
          registroId: id,
          registroEtiqueta: actualizada.nombre,
          broteId: existente.broteId,
          broteCodigo: existente.brote.codigo,
          ...cambioFormulario(diff, ctx),
        });
      }
      return actualizada;
    });
    return ok(t);
  });
}

// DELETE /api/trazabilidades/[id] - baja con motivo
export async function DELETE(req: NextRequest, { params }: RutaPorId) {
  const { id } = await params;
  return darDeBaja(req, id, "Trazabilidad", "BAJA_FISICA", async (ctx) => {
    if (!ctx.motivo)
      return bad("La baja de un registro de trazabilidad exige un motivo explícito.");

    const existente = await db.trazabilidad.findUnique({ where: { id }, include: { brote: true } });
    if (!existente) return notFound("Registro de trazabilidad no encontrado");

    await conTransaccion(async (tx) => {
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
    });
    return ok({ eliminado: true });
  });
}
