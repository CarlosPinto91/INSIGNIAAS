import { conTransaccion, actualizarRegistro, darDeBaja, type RutaPorId } from "../../mutaciones";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, notFound, bad, toDate, toStringOrNull } from "@/lib/iaas/api-helpers";
import { cambioFormulario, registrarEvento, calcularDiff } from "@/lib/iaas/auditoria";

// PUT /api/medidas/[id] - actualizar medida con diff de auditoría
export async function PUT(req: NextRequest, { params }: RutaPorId) {
  const { id } = await params;
  return actualizarRegistro(req, id, "MedidaControl", async (body, ctx) => {
    const existente = await db.medidaControl.findUnique({
      where: { id },
      include: { brote: true },
    });
    if (!existente) return notFound("Medida no encontrada");

    const medida = await conTransaccion(async (tx) => {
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
          cumplido:
            body.cumplido === undefined || body.cumplido === null ? null : Boolean(body.cumplido),
        },
      });
      const diff = calcularDiff(existente, actualizada);
      if (diff.length > 0) {
        await registrarEvento(tx, {
          entidad: "MedidaControl",
          registroId: id,
          registroEtiqueta: actualizada.descripcion.slice(0, 60),
          broteId: existente.broteId,
          broteCodigo: existente.brote.codigo,
          ...cambioFormulario(diff, ctx),
        });
      }
      return actualizada;
    });
    return ok(medida);
  });
}

// DELETE /api/medidas/[id] - baja con motivo explícito
export async function DELETE(req: NextRequest, { params }: RutaPorId) {
  const { id } = await params;
  return darDeBaja(req, id, "MedidaControl", "BAJA_FISICA", async (ctx) => {
    if (!ctx.motivo) return bad("La baja de una medida de control exige un motivo explícito.");

    const existente = await db.medidaControl.findUnique({
      where: { id },
      include: { brote: true },
    });
    if (!existente) return notFound("Medida no encontrada");

    await conTransaccion(async (tx) => {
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
        campos: [
          {
            campo: "descripcion",
            anterior: existente.descripcion,
            posterior: null,
            sensible: false,
          },
        ],
      });
    });
    return ok({ eliminado: true });
  });
}
