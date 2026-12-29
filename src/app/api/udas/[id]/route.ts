import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, notFound, bad } from "@/lib/iaas/api-helpers";
import {
  conTransaccion,
  actualizarRegistro,
  darDeBaja,
  type RutaPorId,
  cambioFormulario,
  registrarEvento,
  calcularDiff,
} from "../../mutaciones";
import { camposUda } from "../campos";

// PUT /api/udas/[id] - actualizar UDA con auditoría; un cambio de CLASIFICACIÓN
// de la muerte es sensible y exige motivo explícito
export async function PUT(req: NextRequest, { params }: RutaPorId) {
  const { id } = await params;
  return actualizarRegistro(
    req,
    id,
    "Uda",
    async (body, ctx) => {
      const existente = await db.uda.findUnique({
        where: { id },
        include: { caso: true, brote: true },
      });
      if (!existente) return notFound("UDA no encontrada");

      const uda = await conTransaccion(async (tx) => {
        const actualizada = await tx.uda.update({
          where: { id },
          data: {
            ...camposUda(body, existente),
          },
          include: { caso: true },
        });
        const diff = calcularDiff(existente, actualizada);
        if (diff.length > 0) {
          await registrarEvento(tx, {
            entidad: "Uda",
            registroId: id,
            registroEtiqueta: `UDA ${actualizada.clasificacion} · ${existente.caso.nombres}`,
            broteId: existente.broteId,
            broteCodigo: existente.brote.codigo,
            ...cambioFormulario(diff, ctx),
          });
        }
        return actualizada;
      });
      return ok(uda);
    },
    " El cambio de clasificación de la muerte exige motivo; regístrelo e intente de nuevo.",
  );
}

// DELETE /api/udas/[id] - baja con motivo (el análisis de la muerte es
// información sensible del expediente)
export async function DELETE(req: NextRequest, { params }: RutaPorId) {
  const { id } = await params;
  return darDeBaja(req, id, "Uda", "BAJA_FISICA", async (ctx) => {
    if (!ctx.motivo)
      return bad(
        "La baja de una unidad de análisis exige un motivo explícito. Los reportes UDA emitidos se conservan.",
      );

    const existente = await db.uda.findUnique({
      where: { id },
      include: { caso: true, brote: true },
    });
    if (!existente) return notFound("UDA no encontrada");

    await conTransaccion(async (tx) => {
      await tx.uda.delete({ where: { id } });
      await registrarEvento(tx, {
        entidad: "Uda",
        registroId: id,
        registroEtiqueta: `UDA ${existente.clasificacion} · ${existente.caso.nombres}`,
        broteId: existente.broteId,
        broteCodigo: existente.brote.codigo,
        tipoOperacion: "BAJA_FISICA",
        motivo: ctx.motivo,
        responsable: ctx.responsable,
        procedencia: "FORMULARIO",
        campos: [
          {
            campo: "clasificacion",
            anterior: existente.clasificacion,
            posterior: null,
            sensible: true,
          },
        ],
      });
    });
    return ok({
      eliminado: true,
      aviso:
        "El registro UDA se eliminó con trazabilidad; los reportes UDA emitidos archivados se conservan.",
    });
  });
}
